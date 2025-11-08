import random

def lambda_handler(event, context):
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

    return {
        "statusCode": 200,
        "body": exercise_str
    }


def create_poly_str(coeff: int, exponent: int, variable: str = "x") -> str:
    """
    Returns a string representation of a single polynomial with the given coefficient, exponent and variable.
    """
    return f"{coeff}*{variable}**{exponent}"
