import json
import os
import boto3
import uuid

COGNITO_USER_POOL_ID = os.environ["COGNITO_USER_POOL_ID"]
COGNITO_CLIENT_ID = os.environ["COGNITO_CLIENT_ID"]

client = boto3.client("cognito-idp")


def lambda_handler(event, context):
             try:
                 body = json.loads(event.get("body", "{}"))
                 username = body.get("username")
                 password = body.get("password")
                 email = body.get("email")

                 if not username or not password or not email:
                     return {
                         "statusCode": 400,
                         "body": json.dumps({"error": "username, password, and email are required"})
                     }

                 response = client.admin_create_user(
                     UserPoolId=COGNITO_USER_POOL_ID,
                     Username=email,
                     TemporaryPassword=password,
                     UserAttributes=[
                         {"Name": "custom:display_username", "Value": username}
                     ],
                     MessageAction="SUPPRESS"  # prevent email sending
                 )

                 # Optionally: set password permanently
                 client.admin_set_user_password(
                     UserPoolId=COGNITO_USER_POOL_ID,
                     Username=email,
                     Password=password,
                     Permanent=True
                 )

                 return {
                     "statusCode": 201,
                     "body": json.dumps({"message": "User created successfully", "username": username})
                 }

             except client.exceptions.UsernameExistsException:
                 return {
                     "statusCode": 400,
                     "body": json.dumps({"error": "Username already exists"})
                 }

             except Exception as e:
                 return {
                     "statusCode": 500,
                     "body": json.dumps({"error": str(e)})
                 }
