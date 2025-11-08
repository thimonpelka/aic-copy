import random

def lambda_handler(event, context):
    """
    Generates a multiplication exercise.

    :param event: input data passed to the Lambda function
    :param context: metadata about the invocation (timeout, log group, etc.)
    """
    numbers = [str(random.randint(1, 100)) for _ in range(2)]
    exercise_str = " * ".join(numbers)

    return {
        "statusCode": 200,
        "body": exercise_str
    }
