import os
import json
import boto3

from shared.return_messages import error_message, success_message

sns = boto3.client("sns")

def lambda_handler(event, context):
    print("Received Request. Handling now...")
    body = json.loads(event.get("body", {}))

    exerciseType = body.get("exerciseType", "")
    del body["exerciseType"]
    forwarded = body

    match exerciseType:
        case "addition":
            sns.publish(
                TopicArn=os.environ["ADDITION_TOPIC"],
                Message=json.dumps(forwarded)
            )
            print("Published to ADDITION_TOPIC")
        case "multiplication":
            sns.publish(
                TopicArn=os.environ["MULTIPLICATION_TOPIC"],
                Message=json.dumps(forwarded)
            )
            print("Published to MULTIPLICATION_TOPIC")
        case "derivative":
            sns.publish(
                TopicArn=os.environ["DERIVATIVES_TOPIC"],
                Message=json.dumps(forwarded)
            )
            print("Published to DERIVATIVES_TOPIC")
        case _:
            return error_message()
    
    return success_message()
