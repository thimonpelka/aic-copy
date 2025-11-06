import boto3
import os

dynamodb = boto3.resource(
    'dynamodb', endpoint_url=os.environ.get('AWS_ENDPOINT'))
users_table = dynamodb.Table(os.environ.get('USERS_TABLE_NAME'))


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

    print("Succesfully handled event.")
    return event
