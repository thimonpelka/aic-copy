run: install build compose bootstrap synth deploy

run-inside-container: install build bootstrap synth deploy

.PHONY: install build synth deploy bootstrap clean docker-run

install:
	npm install

compose:
	docker compose down
	docker compose up -d

stop:
	docker compose down

build:
	npm run build

synth:
	npm run synth:local

bootstrap:
	@echo "Setting up AWS credentials for LocalStack..."
	npm run bootstrap:local

deploy:
	@echo "Deploying to LocalStack..."
	npm run deploy:local

clean:
	rm -rf node_modules dist cdk.out

docker-run:
	docker compose up --build app
