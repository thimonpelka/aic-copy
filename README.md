# README

# E-Learning Platform

An E-Learning application that generates mathematics questions for users, allows them to submit answers, and tracks their success rate over time.

This project was developed as part of a university assignment and focuses on cloud-based architecture, containerization, and serverless components.

---

## Description

The E-Learning Platform provides users with automatically generated mathematics questions. Users can answer these questions directly in the application, and the system records their performance statistics, such as success rate.

The application supports multiple types of mathematical questions and uses AWS services (via LocalStack for local development) to simulate a cloud-native environment.

---

## Features

- Generates random mathematics questions
  - Multiplication
  - Addition
  - Derivatives
- Allows users to answer generated questions
- Tracks user performance and success rate
- User authentication via AWS Cognito
- Cloud-based data storage and backend services

---

## Tech Stack

### Frontend
- Angular
  - TypeScript (`.ts`)
  - HTML (`.html`)
  - CSS (`.css`)

### Backend
- TypeScript backend services
- Python for AWS Lambda functions
- Docker & Docker Compose for containerization

### Cloud & Infrastructure
- AWS S3 (for data storage, e.g. images)
- AWS DynamoDB (database)
- AWS Cognito (user authentication)
- AWS Lambda (containerized)
- LocalStack (local AWS service emulation)

> **Note:** The core application is wrapped in a Docker container, and each Lambda function is packaged and deployed as a separate container.

---

## Prerequisites

To run the application locally, you need:

- Docker & Docker Compose
- Node.js & npm (for dependency installation)
- A **LocalStack Pro license key** set as an environment variable

---

## Installation & Running the Application

1. Ensure Docker is running on your machine  
2. Set your LocalStack Pro license key in your environment:
   ```bash
   export LOCALSTACK_API_KEY=your_key_here
   ```
3. Start the application using Docker Compose:
```bash
docker compose up
```

The application will start all required services automatically.

---

## USAGE

- The application is hosted locally at:
```bash
localhost:4566
```
- Users can authenticate, generate math questions, submit answers, and view their performance statistics.

---

## Limitations

- Initial deployment can take 2–3 minutes
- Some API requests may be slower on first invocation due to Lambda cold starts
- Intended for academic purposes, not production use

---

## License

This project is not licensed and was developed for a university assignment.
