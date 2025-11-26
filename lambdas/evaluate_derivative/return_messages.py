import json


def user_missing_message():
    return {
        'statusCode': 400,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            # 'Access-Control-Allow-Credentials': True,
        },
        'body': json.dumps({'error': "Missing or invalid 'user' parameter"})
    }


def success_message(new_items):
    return {
        'statusCode': 201,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            # 'Access-Control-Allow-Credentials': True,
        },
        'body': json.dumps({'inserted': new_items})
    }


def error_message():
    return {
        'statusCode': 500,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            # 'Access-Control-Allow-Credentials': True,
        },
        'body': 'Internal Server Error'
    }


def error_auth():
    return {
        "statusCode": 400,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
        },
        'body': {
            "error": "Not logged in"
        }
    }