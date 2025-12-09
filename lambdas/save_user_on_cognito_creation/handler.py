import json

import boto3
import os

dynamodb = boto3.resource(
    'dynamodb', endpoint_url=os.environ.get('AWS_ENDPOINT'))
users_table = dynamodb.Table(os.environ.get('USERS_TABLE_NAME'))

TOPICS = {
    "addition": os.environ.get("ADDITION_TOPIC_ARN"),
    "multiplication": os.environ.get("MULTIPLICATION_TOPIC_ARN"),
    "derivative": os.environ.get("DERIVATIVE_TOPIC_ARN"),
}
sns = boto3.client('sns')


def lambda_handler(event, context):
    """
    Triggered by Cognito PostConfirmation to create a user in DynamoDB.
    """
    print("Received Event. Handling now...")

    user_sub = event['userName']        # Cognito user ID
    email = event['request']['userAttributes']['email']

    users_table.put_item(Item={
        'id': user_sub,
        'email': email
    })
    publish_task_request(user_sub, 5, "addition")
    publish_task_request(user_sub, 5, "multiplication")
    publish_task_request(user_sub, 5, "derivative")

    print("Succesfully handled event.")
    return event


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
