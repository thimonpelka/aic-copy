import json
import os
import boto3
from boto3.dynamodb.conditions import Key

dynamodb = boto3.resource(
    'dynamodb', endpoint_url=os.environ.get('AWS_ENDPOINT'))
exercises_table = dynamodb.Table(os.environ.get('EXERCISES_TABLE_NAME'))

# Temporarily disabled
REQUIRE_AUTH = True

# def initialize_clients():
#     if os.environ.get("ENVIRONMENT") == "local":
#         endpoint_url = "http://localstack:4566"
#         sns = boto3.client('sns', endpoint_url=endpoint_url)
#         s3 = boto3.client('s3', endpoint_url=endpoint_url)
#         print("Initialized clients for local environment")
#     else:
#         sns = boto3.client('sns')
#         s3 = boto3.client('s3')
#         print('Initialized clients for AWS environment')
#
#     return sns, s3


def lambda_handler(event, context):
    print("Received Request. Handling now...")
    try:
        print(f"Event: {event}")
        if REQUIRE_AUTH:
            if 'authorizer' not in event['requestContext']:
                return {
                    "statusCode": 400,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                    },
                    'body': {
                        "error": "Not logged in"
                    }
                }
            user_sub = event['requestContext']['authorizer']['claims']['email']
        else:
            user_sub = "123"

        response = exercises_table.query(
            KeyConditionExpression=Key('userId').eq(user_sub)
        )

        exercises = []
        for item in response.get('Items', []):
            if (item['userId'] == user_sub):
                exercises.append({
                    'userId': item['userId'],
                    'exerciseId': item.get('exerciseId'),
                    'type': item.get('type'),
                    'task': item.get('task'),
                    'solution_submitted': bool(item.get('solution_submitted')),
                    'solved': bool(item.get('solved')),
                })

        print(f"Succesfully queried exercises: {exercises}")
        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            },
            'body': json.dumps({'exercises': exercises})
        }

    except Exception as e:
        print(f"Error occured during lambda: {e}")
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            },
            'body': json.dumps({'error': str(e)})
        }
