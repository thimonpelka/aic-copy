import ast
import operator as op
from sympy import diff, sympify



def safeEval(expr):
    """
    Safely evaluate arithmetic expressions to prevent arbitrary code-execution.
    """
    # Allowed operators
    OPS = {ast.Add: op.add, ast.Sub: op.sub, ast.Mult: op.mul, ast.Div: op.truediv, ast.Pow: op.pow, ast.USub: op.neg}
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
                     taskType: str) -> bool:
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
    return str(solution) == userSolution
