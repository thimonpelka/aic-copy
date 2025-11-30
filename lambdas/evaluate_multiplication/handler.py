import json
import os
import boto3

from shared.utils import evaluateExercise
from shared.return_messages import successful_creation_message, error_message


# Get database for database interaction
dynamodb = boto3.resource(
    'dynamodb',
    endpoint_url=os.environ.get('AWS_ENDPOINT')
)

# Get Exercise Table for storing exercises
exercises_table = dynamodb.Table(
    os.environ.get('EXERCISES_TABLE_NAME')
)

EXERCISE_TYPE = "multiplication"

def lambda_handler(event, context):
    print("Received Request. Handling now...")
    try:
        for record in event.get("Records", []):
            sqs_body = json.loads(record.get("body", "{}"))
            sns_body = json.loads(sqs_body.get("Message", "{}"))
            userId = sns_body.get("userId")
            exerciseId = sns_body.get("exerciseId")
            userSolution = sns_body.get("userSolution")

            # get the exercise-item from the database
            response = exercises_table.get_item(
                Key={
                    "userId": userId,
                    "exerciseId": exerciseId
                }
            )

            # get the task and evaluate the solution
            exerciseEntry = response.get("Item")
            evaluation = evaluateExercise(task=exerciseEntry["task"],
                                          userSolution=userSolution,
                                          taskType=EXERCISE_TYPE)

            # update the items entries
            exerciseEntry["user_solution"] = userSolution
            exerciseEntry["solution_submitted"] = True
            exerciseEntry["solved"] = evaluation

            # update the item in the database (simple overwrite)
            exercises_table.put_item(Item=exerciseEntry)

            print(f"Succesfully created new exercises: {exerciseEntry}")
            return successful_creation_message(exerciseEntry)
    except Exception as e:
        print(f"Error occured during lambda: {e}")
        return error_message()
