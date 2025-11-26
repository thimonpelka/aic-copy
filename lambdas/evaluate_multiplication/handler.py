import json
import os
import ast
import operator as op
from sympy import diff, sympify
import boto3

from return_messages import success_message, error_message, error_auth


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
REQUIRE_AUTH = False

# Allowed operators
OPS = {ast.Add: op.add, ast.Sub: op.sub, ast.Mult: op.mul, ast.Div: op.truediv, ast.Pow: op.pow, ast.USub: op.neg}


def safeEval(expr):
    """
    Safely evaluate arithmetic expressions to prevent arbitrary code-execution.
    """
    def _eval(node):
        if isinstance(node, ast.Constant):
            return node.value
        if isinstance(node, ast.BinOp):
            return OPS[type(node.op)](_eval(node.left), _eval(node.right))
        if isinstance(node, ast.UnaryOp):
            return OPS[type(node.op)](_eval(node.operand))
        raise TypeError(f"Unsupported expression: {node}")

    return _eval(ast.parse(expr, mode='eval').body)


def evaluateExercise(task: str,
                     userSolution: str,
                     taskType: str = EXERCISE_TYPE) -> bool:
    """
    Checks if the actual solution to the exercise (calculated here) is equal to the solution the user submitted.

    :param task:            The exercise task as a string.
    :param userSolution:    The solution which should be checked.
    :param taskType:        The type of the exercise task (either 'addition', 'multiplication' or 'derivative')
    :return:                A boolean, True if the solution is correct, False if not.
    """
    if taskType == "derivative":
        solution = diff(task)
        userSolution = sympify(userSolution)
    else:
        solution = safeEval(task)
    return solution == userSolution


def lambda_handler(event, context):
    print("Received Request. Handling now...")
    try:
        if REQUIRE_AUTH:
            if 'authorizer' not in event['requestContext']:
                return error_auth()
            userId = event['requestContext']['authorizer']['claims']['sub']
        else:
            userId = "123"

        body = json.loads(event.get("body", "{}"))
        exerciseId = body.get("exerciseId")
        userSolution = body.get("userSolution")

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
                                       userSolution=userSolution)

        # update the items entries
        exerciseEntry["user_solution"] = userSolution
        exerciseEntry["solved"] = evaluation

        # update the item in the database (simple overwrite)
        exercises_table.put_item(Item=exerciseEntry)

        print(f"Succesfully created new exercises: {exerciseEntry}")
        return success_message(exerciseEntry)
    except Exception as e:
        print(f"Error occured during lambda: {e}")
        return error_message()
