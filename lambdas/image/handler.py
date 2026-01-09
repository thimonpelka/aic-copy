import json
import boto3
import os

BUCKET = os.environ["IMAGE_BUCKET"]

s3 = boto3.client("s3",
                  endpoint_url="http://localhost:4566")

def lambda_handler(event, context):
    method = event.get("httpMethod")
    if method == "POST":
            return handle_post(event)

    if method == "GET":
            return handle_get(event)

    return {
            "statusCode": 405,
            "body": "Method Not Allowed"
    }



def handle_post(event):
    body = json.loads(event.get("body", "{}"))

    file_key = body["key"]
    file_type = body.get("contentType", "image/png")

    upload_url = s3.generate_presigned_url(
        ClientMethod="put_object",
        Params={
            "Bucket": BUCKET,
            "Key": file_key,
            "ContentType": file_type,
        },
        ExpiresIn=300
    )

    return {
        "statusCode": 200,
        "body": json.dumps({"url": upload_url})
    }


def handle_get(event):
    params = event.get("queryStringParameters", {}) or {}

    file_key = params.get("key")
    if not file_key:
        return {
            "statusCode": 400,
            "body": "Missing ?key= query parameter"
        }



    download_url = s3.generate_presigned_url(
        ClientMethod="get_object",
        Params={
            "Bucket": BUCKET,
            "Key": file_key,
        },
        ExpiresIn=300
    )

    return {
        "statusCode": 200,
        "body": json.dumps({"url": download_url})
    }