import os
import random
import uuid
import json
import boto3
from shared.return_messages import user_missing_message, successful_creation_message, error_message


# Get database for database interaction
dynamodb = boto3.resource(
    'dynamodb',
    endpoint_url=os.environ.get('AWS_ENDPOINT')
)

# Get Exercise Table for storing exercises
exercises_table = dynamodb.Table(
    os.environ.get('EXERCISES_TABLE_NAME')
)

EXERCISE_TYPE = "addition"


def generate_task():
    """
    Generates an addition exercise.

    :param event: input data passed to the Lambda function
    :param context: metadata about the invocation (timeout, log group, etc.)
    """
    amnt_numbers = random.randint(2, 5)
    numbers = [str(random.randint(0, 999)) for _ in range(amnt_numbers)]

    exercise_str = " + ".join(numbers)

    return exercise_str


def lambda_handler(event, context):
    print("Received Request. Handling now...")
    try:

        record = event['Records'][0]
        body = record["body"]
        if isinstance(body, str):
            body = json.loads(body)  # parse SQS wrapper

        sns_message = body["Message"]
        if isinstance(sns_message, str):
            sns_message = json.loads(sns_message)  # parse the original payload

        params = sns_message.get("queryStringParameters") or {}
        user = params.get("user")
        if not user or not user.strip():
            print("User missing! Skipping record.")

        count = int(params.get("count", 1))
        print("User:", user)
        print("Count:", count)


        new_items = []
        for i in range(count):
            exercise_id = str(uuid.uuid4())
            item = {
                'userId': user,             # link exercise to given user
                'exerciseId': exercise_id,
                'type': EXERCISE_TYPE,
                'task': generate_task(),
                'solution_submitted': False,
                'user_solution': '',
                'solved': False,
            }
            exercises_table.put_item(Item=item)
            new_items.append(item)

        print(f"Succesfully created new exercises: {new_items}")
        return successful_creation_message(new_items)
    except Exception as e:
        print(f"Error occured during lambda: {e}")
        return error_message()
