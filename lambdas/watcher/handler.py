import os

import boto3
import json
import logging
from botocore.exceptions import ClientError

logger = logging.getLogger()
logger.setLevel(logging.INFO)
sns = boto3.client('sns')
TOPICS = {
    "addition": os.environ.get("ADDITION_TOPIC_ARN"),
    "multiplication": os.environ.get("MULTIPLICATION_TOPIC_ARN"),
    "derivative": os.environ.get("DERIVATIVE_TOPIC_ARN"),
}

# Get database for database interaction
dynamodb = boto3.resource(
    'dynamodb',
    endpoint_url=os.environ.get('AWS_ENDPOINT')
)

# Get Exercise Table for storing exercises
exercises_table = dynamodb.Table(
    os.environ.get('EXERCISES_TABLE_NAME')
)




from boto3.dynamodb.conditions import Key, Attr

def query_number_of_unfinished_per_given_type_tasks( type_, user_id):
    """
    Queries tasks for a given type and user where completed=False.
    Returns the count of items.
    """
    try:
        response = exercises_table.query(
            KeyConditionExpression=Key("userId").eq(user_id),
            FilterExpression=Attr("type").eq(type_) & Attr("solution_submitted").eq(False)

        )
        items_count = len(response.get("Items", []))

        return items_count < 5
    except ClientError as err:
        logger.error(
            "Couldn't query tasks for user %s and type %s. Here's why: %s: %s",
            user_id,
            type_,
            err.response["Error"]["Code"],
            err.response["Error"]["Message"],
        )
        raise
    else:
        return len(response.get("Items", []))



def lambda_handler(event, context):
    responses = []

    for record in event['Records']:
        print("Stream record:", json.dumps(record, indent=2))

        if record['eventName'] in ('INSERT', 'MODIFY'):
            new_image = record['dynamodb']['NewImage']
            type_ = new_image['type']['S']
            user_id = new_image['userId']['S']

            unfinished_count = query_number_of_unfinished_per_given_type_tasks(type_, user_id)

            if unfinished_count:
                response = publish_task_request(user_id, 5, type_)
                responses.append(response)

    return f"Successfully processed {len(event['Records'])} records. Responses: {responses}"





def publish_task_request(user_id: str, count: int, task_type: str):
    topic_arn = TOPICS[task_type]
    payload = {
        "queryStringParameters": {
            "user": user_id,
            "count": count
        }
    }
    response = sns.publish(
        TopicArn=topic_arn,
        Message=json.dumps(payload)
    )
    print("SNS publish response:", response)
    return f"Published to {task_type} topic: {response}"
