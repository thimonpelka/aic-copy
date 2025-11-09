import os
import uuid
import boto3
from return_messages import user_missing_message, successful_creation_message, error_message

# Get database for database interaction
dynamodb = boto3.resource(
    'dynamodb',
    endpoint_url=os.environ.get('AWS_ENDPOINT')
)

# Get Exercise Table for storing exercises
exercises_table = dynamodb.Table(
    os.environ.get('EXERCISES_TABLE_NAME')
)

EXERCISE_TYPE = "ADDITION"


def generate_task():
    # TODO: Change
    return "1 + 1"


def lambda_handler(event, context):
    print("Received Request. Handling now...")
    try:
        params = event.get("queryStringParameters") or {}

        user = params.get("user")
        if not user or not user.strip():
            return user_missing_message()

        count = int(params.get("count", 1))

        new_items = []
        for i in range(count):
            exercise_id = str(uuid.uuid4())
            item = {
                'userId': user,             # link exercise to given user
                'exerciseId': exercise_id,
                'type': EXERCISE_TYPE,
                'task': generate_task(),
                'solution_submitted': False,
                'solved': False,
            }
            exercises_table.put_item(Item=item)
            new_items.append(item)

        print(f"Succesfully created new exercises: {new_items}")
        return successful_creation_message(new_items)
    except Exception as e:
        print(f"Error occured during lambda: {e}")
        return error_message()
