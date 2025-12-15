import json
import os
import boto3
from boto3.dynamodb.conditions import Key

dynamodb = boto3.resource(
    "dynamodb",
    endpoint_url=os.environ.get("AWS_ENDPOINT")
)

answers_table = dynamodb.Table(os.environ["ANSWERS_TABLE_NAME"])

REQUIRE_AUTH = True


def compute_grade(ratio: float) -> int:
    if ratio > 0.87:
        return 1
    elif ratio >= 0.74:
        return 2
    elif ratio >= 0.59:
        return 3
    elif ratio >= 0.49:
        return 4
    else:
        return 5


def lambda_handler(event, context):
    print("Fetching statistics…")
    print(event)

    try:
        # ----------------------------
        # Determine user
        # ----------------------------
        if REQUIRE_AUTH:
            if 'authorizer' not in event['requestContext']:
                return {
                    "statusCode": 400,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                    },
                    'body': {"error": "Not logged in"}
                }
            user_sub = event["requestContext"]["authorizer"]["claims"]["email"]

        else:
            user_sub = "123"

        print("the user sub:"+ user_sub)
        # ----------------------------
        # Fetch all answers/tasks for this user
        # ----------------------------
        response = answers_table.query(
            KeyConditionExpression=Key("userId").eq(user_sub)
        )

        items = response.get("Items", [])
        print(f"Loaded {len(items)} answers/tasks.")

        # ----------------------------
        # Aggregate per exercise type
        # ----------------------------
        # e.g., stats["multiplication"] = {"correct": X, "incorrect": Y, "tasks": [...]}
        stats = {}

        for item in items:
            exercise_type = item.get("type", "unknown")
            solved = bool(item.get("solved"))
            solution_submitted = bool(item.get("solution_submitted", False))
            task_content = item.get("task", {})

            if exercise_type not in stats:
                stats[exercise_type] = {
                    "correct": 0, "incorrect": 0, "tasks": []}

            # Count for grading
            if solved:
                stats[exercise_type]["correct"] += 1
            else:
                stats[exercise_type]["incorrect"] += 1

            # Append to tasks only if solution was submitted
            if solution_submitted:
                stats[exercise_type]["tasks"].append({
                    "exerciseId": item.get("exerciseId"),
                    "task": task_content,
                    "solved": solved,
                    "solution_submitted": solution_submitted
                })

        # ----------------------------
        # Build results array
        # ----------------------------
        results = []

        for ex_type, values in stats.items():
            correct = values["correct"]
            incorrect = values["incorrect"]
            total = correct + incorrect
            ratio = correct / total if total > 0 else 0
            grade = compute_grade(ratio)

            results.append({
                "type": ex_type,
                "correct": correct,
                "incorrect": incorrect,
                "ratio": ratio,
                "grade": grade,
                "exercises": values["tasks"]
            })

        print("Final statistics prepared.")
        return {
            "statusCode": 200,
            "headers": {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*"
            },
            "body": json.dumps({
                "statistics": results
            })
        }

    except Exception as e:
        print("ERROR:", str(e))
        return {
            "statusCode": 500,
            "headers": {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*"
            },
            "body": json.dumps({"error": str(e)})
        }
