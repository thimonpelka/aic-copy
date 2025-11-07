run: install build bootstrap synth deploy

.PHONY: install build synth deploy bootstrap clean

# Load environment variables from .env if it exists
-include .env
export

install:
	npm install

build:
	npm run build

synth:
	npm run synth:local

bootstrap:
	@echo "Setting up AWS credentials for LocalStack..."
	@export AWS_ACCESS_KEY_ID=test && \
	export AWS_SECRET_ACCESS_KEY=test && \
	export AWS_DEFAULT_REGION=eu-west-1 && \
	npm run bootstrap:local

deploy:
	@echo "Deploying to LocalStack..."
	@export AWS_ACCESS_KEY_ID=test && \
	export AWS_SECRET_ACCESS_KEY=test && \
	export AWS_DEFAULT_REGION=eu-west-1 && \
	npm run build && \
	npm run deploy:local

clean:
	rm -rf node_modules dist cdk.out

# Quick setup for first-time use
setup: install build bootstrap
	@echo "Setup complete! Run 'make deploy' to deploy to LocalStack"
