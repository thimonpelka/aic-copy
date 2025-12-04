import json
import random
import os
import uuid
import boto3
from shared.return_messages import user_missing_message, successful_creation_message, error_message

# Get database for database interaction
dynamodb = boto3.resource(
    'dynamodb',
    endpoint_url=os.environ.get('AWS_ENDPOINT')
)

# Get Exercise Table for storing exercises
exercises_table = dynamodb.Table(
    os.environ.get('EXERCISES_TABLE_NAME')
)

EXERCISE_TYPE = "derivative"


def generate_task():
    """
    Generates a differentiation exercise.

    :param event: input data passed to the Lambda function
    :param context: metadata about the invocation (timeout, log group, etc.)
    """
    poly_len = random.randint(2, 5)
    coeffs = random.sample(range(1, 25), poly_len)
    exps = random.sample(range(1, 15), poly_len)
    polys = list(map(lambda args: create_poly_str(*args), zip(coeffs, exps)))

    exercise_str = " + ".join(polys)

    return exercise_str


def create_poly_str(coeff: int, exponent: int, variable: str = "x") -> str:
    """
    Returns a string representation of a single polynomial with the given coefficient, exponent and variable.
    """
    return f"{coeff}*{variable}**{exponent}"


def lambda_handler(event, context):
    print("Received Request. Handling now...")
    try:
        record = event['Records'][0]
        body = record["body"]
        if isinstance(body, str):
            body = json.loads(body)  # parse SQS wrapper

        sns_message = body["Message"]
        if isinstance(sns_message, str):
            sns_message = json.loads(sns_message)  # parse the original payload

        params = sns_message.get("queryStringParameters") or {}
        user = params.get("user")
        if not user or not user.strip():
            return user_missing_message()

        count = int(params.get("count", 1))

        new_items = []
        for i in range(count):
            exercise_id = str(uuid.uuid4())
            item = {
                'userId': user,             # link exercise to given user
                'exerciseId': exercise_id,
                'type': EXERCISE_TYPE,
                'task': generate_task(),
                'solution_submitted': False,
                'user_solution': '',
                'solved': False,
            }
            exercises_table.put_item(Item=item)
            new_items.append(item)

        print(f"Succesfully created new exercises: {new_items}")
        return successful_creation_message(new_items)
    except Exception as e:
        print(f"Error occured during lambda: {e}")
        return error_message()
