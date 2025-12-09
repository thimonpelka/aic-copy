# ---- Base image ----
FROM node:20-bullseye

# Install dependencies for AWS CDK + LocalStack usage
RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    make \
    && rm -rf /var/lib/apt/lists/*

# Install AWS CLI (useful for debugging)
RUN pip3 install awscli localstack-client

# Set working directory
WORKDIR /app

# Copy dependency files first for caching
COPY package*.json tsconfig.json cdk.json cdk.context.json docker-compose*.yml requirements.txt Makefile .env ./

# Install dependencies
RUN npm install

# Copy rest of the project
COPY lib ./lib
COPY bin ./bin
COPY web_ui/elearning-frontend/ ./web_ui/elearning-frontend/

# Optional: copy lambda code if CDK needs it
COPY lambdas ./lambdas
COPY layers ./layers

# Expose LocalStack default port
EXPOSE 4566

# Set environment variables for LocalStack/CDK
ENV AWS_ACCESS_KEY_ID=test \
    AWS_SECRET_ACCESS_KEY=test \
    AWS_DEFAULT_REGION=eu-west-1 \
    LOCALSTACK_HOSTNAME=localstack \
    EDGE_PORT=4566

# Default command runs make run (you can override this)
CMD ["make", "run-inside-container"]
