import json
import os
import uuid
import boto3

dynamodb = boto3.resource(
    'dynamodb', endpoint_url=os.environ.get('AWS_ENDPOINT'))
exercises_table = dynamodb.Table(os.environ.get('EXERCISES_TABLE_NAME'))

# Temporarily disabled
REQUIRE_AUTH = False

SUPPORTED_TYPES = ["addition", "multiplication", "derivatives"]


def validate_exercise_type(exercise_type):
    if exercise_type not in SUPPORTED_TYPES:
        return {
            "statusCode": 400,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps({
                "error": f"Invalid type '{exercise_type}'. Supported types are: {', '.join(SUPPORTED_TYPES)}"
            })
        }
    return None


def lambda_handler(event, context):
    print("Received Request. Handling now...")
    try:
        # Extract authenticated user from request context
        print(f"Event: {event}")
        if REQUIRE_AUTH:
            if 'authorizer' not in event['requestContext']:
                return {
                    "statusCode": 400,
                    'headers': {'Content-Type': 'application/json'},
                    'body': {
                        "error": "Not logged in"
                    }
                }
            user_sub = event['requestContext']['authorizer']['claims']['sub']
        else:
            user_sub = "123"

        # Optional query parameters
        params = event.get("queryStringParameters") or {}
        exercise_type = params.get("type")

        res = validate_exercise_type(exercise_type)
        if (res is not None):
            return res

        count = int(params.get("count", 5))

        new_items = []
        for i in range(count):
            exercise_id = str(uuid.uuid4())
            item = {
                'userId': user_sub,                # link exercise to Cognito user
                'exerciseId': exercise_id,
                'type': exercise_type,
                'task': f'Task #{i + 1} for {exercise_type}',
                'solution_submitted': False,
                'solved': False,
            }
            exercises_table.put_item(Item=item)
            new_items.append(item)

        print(f"Succesfully created new exercises: {new_items}")
        return {
            'statusCode': 201,
            'headers': {'Content-Type': 'application/json'},
            'body': json.dumps({'inserted': new_items})
        }

    except Exception as e:
        print(f"Error occured during lambda: {e}")
        return {
            'statusCode': 500,
            'headers': {'Content-Type': 'application/json'},
            'body': json.dumps({'error': str(e)})
        }
