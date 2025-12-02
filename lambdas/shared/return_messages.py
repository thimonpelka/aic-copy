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


def successful_creation_message(new_items):
    return {
        'statusCode': 201,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            # 'Access-Control-Allow-Credentials': True,
        },
        'body': json.dumps({'inserted': new_items})
    }


def success_message():
    return {
        'statusCode': 200,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            # 'Access-Control-Allow-Credentials': True,
        },
        'body': json.dumps({'message': 'OK'})
    }

def error_message():
    return {
        'statusCode': 500,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            # 'Access-Control-Allow-Credentials': True,
        },
        'body': json.dumps({'message': 'Internal Server Error'})
    }
