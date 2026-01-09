import os
import boto3
import json

def lambda_handler(event, context):
    user_pool_id = os.environ["USER_POOL_ID"]
    users_table_name = os.environ["USERS_TABLE_NAME"]
    is_local = os.environ.get("IS_LOCAL", "false") == "true"

    endpoint = os.environ.get("LOCALSTACK_ENDPOINT", None)

    cognito = boto3.client(
        "cognito-idp",
        region_name="eu-west-1",
        aws_access_key_id="test",
        aws_secret_access_key="test",
        endpoint_url=endpoint if is_local else None,
    )

    dynamodb = boto3.resource(
        "dynamodb",
        region_name="eu-west-1",
        aws_access_key_id="test",
        aws_secret_access_key="test",
        endpoint_url=endpoint if is_local else None,
    )

    users_table = dynamodb.Table(users_table_name)

    TEST_USER = {
        "id": "testuser",
        "email": "testuser@example.com",
        "display_username": "TestUser",
        "password": "TempPass123!",
    }

    try:
        cognito.admin_create_user(
            UserPoolId=user_pool_id,
            Username=TEST_USER["email"],
            UserAttributes=[
                {"Name": "email", "Value": TEST_USER["email"]},
                {"Name": "email_verified", "Value": "true"},
                {"Name": "custom:display_username", "Value": TEST_USER["display_username"]},
            ],
            MessageAction="SUPPRESS",  # No email
        )

        cognito.admin_set_user_password(
            UserPoolId=user_pool_id,
            Username=TEST_USER["email"],
            Password=TEST_USER["password"],
            Permanent=True,
        )

        users_table.put_item(Item={
            "id": TEST_USER["id"],
            "email": TEST_USER["email"],
            "display_username": TEST_USER["display_username"],
        })

        return {
            "status": "success",
            "message": "Test user created successfully",
        }

    except Exception as e:
        return {
            "status": "error",
            "error": str(e),
        }
