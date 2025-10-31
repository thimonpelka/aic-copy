import json
import os
import boto3

dynamodb = boto3.resource(
    'dynamodb', endpoint_url=os.environ.get('AWS_ENDPOINT'))
exercises_table = dynamodb.Table(os.environ['EXERCISES_TABLE'])


def initialize_clients():
    if os.environ.get("ENVIRONMENT") == "local":
        endpoint_url = "http://localstack:4566"
        sns = boto3.client('sns', endpoint_url=endpoint_url)
        s3 = boto3.client('s3', endpoint_url=endpoint_url)
        print("Initialized clients for local environment")
    else:
        sns = boto3.client('sns')
        s3 = boto3.client('s3')
        print('Initialized clients for AWS environment')

    return sns, s3


def lambda_handler(event, context):
    # sns, s3 = initialize_clients()

    print("Received event:", event)
    return {
        "statusCode": 200,
        "body": "Hello from LocalStack Lambda!"
    }

    # try:
    #     response = exercises_table.scan()
    #
    #     exercises = []
    #     for item in response.get('Items', []):
    #         if item['SK'] == 'METADATA':
    #             exercises.append({
    #                 # 'courseId': item['PK'].replace('COURSE#', ''),
    #                 # 'title': item.get('title'),
    #                 # 'description': item.get('description'),
    #                 # 'instructorId': item.get('instructorId'),
    #             })
    #
    #     return {
    #         'statusCode': 200,
    #         'headers': {'Content-Type': 'application/json'},
    #         'body': json.dumps({'exercises': exercises})
    #     }
    #
    # except Exception as e:
    #     return {
    #         'statusCode': 500,
    #         'headers': {'Content-Type': 'application/json'},
    #         'body': json.dumps({'error': str(e)})
    #     }
    #
