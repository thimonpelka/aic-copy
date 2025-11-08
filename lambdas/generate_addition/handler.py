import random

def lambda_handler(event, context):
    """
    Generates an addition exercise.

    :param event: input data passed to the Lambda function
    :param context: metadata about the invocation (timeout, log group, etc.)
    """
    amnt_numbers = random.randint(2, 5)
    numbers = [str(random.randint(0, 999)) for _ in range(amnt_numbers)]

    exercise_str = " + ".join(numbers)

    return {
        "statusCode": 200,
        "body": exercise_str
    }
