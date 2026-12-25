# Masala Bhav Tracker: 3-Tier Application with a GitOps DevOps Pipeline

A 3-tier web application (React, Node.js, PostgreSQL) deployed on AWS using Infrastructure as Code, containers, Kubernetes, CI/CD, GitOps and monitoring.

The application records spice prices by item, supplier and date, and keeps the price history. The focus of this project is the **DevOps lifecycle** around it.

## Table of Contents

- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [CI/CD and GitOps Flow](#cicd-and-gitops-flow)
- [Repository Structure](#repository-structure)
- [Run Locally with Docker Compose](#run-locally-with-docker-compose)
- [Setup](#setup)
- [Accessing the Services](#accessing-the-services)
- [API Reference](#api-reference)
- [Monitoring and Alerts](#monitoring-and-alerts)
- [Security](#security)
- [Limitations and Future Work](#limitations-and-future-work)
- [Cleanup](#cleanup)

## Architecture

```mermaid
flowchart LR
    U[User] -->|SSH tunnel| I[Traefik Ingress]
    subgraph EC2["AWS EC2 (Ubuntu 24.04, k3s)"]
        I --> W["Frontend: React + Nginx (2 pods)"]
        W -->|/api| A["Backend: Node.js + Express (2 pods)"]
        A --> D[("PostgreSQL StatefulSet")]
        D --- V[("Persistent Volume")]
        P[Prometheus] --> G[Grafana]
    end
```

- **Infrastructure:** Terraform creates the VPC, public subnet, internet gateway, route table, security group, key pair and EC2 instance in `ap-south-1`. State is stored in Amazon S3.
- **Server:** a single `m7i-flex.large` (2 vCPU, 8 GB RAM) with a 30 GB encrypted gp3 volume.

## Tech Stack

| Layer | Tools |
|---|---|
| Frontend | React, Vite, Nginx |
| Backend | Node.js, Express |
| Database | PostgreSQL 17 |
| Cloud | AWS (EC2, VPC, S3) |
| Infrastructure as Code | Terraform |
| Configuration Management | Ansible |
| Containers | Docker, Docker Compose, Docker Hub |
| Orchestration | Kubernetes (k3s), Helm |
| CI | Jenkins |
| CD | Argo CD (GitOps) |
| Monitoring | Prometheus, Grafana, Alertmanager |

## CI/CD and GitOps Flow

```mermaid
flowchart LR
    Dev[Developer] -->|git push| GH[GitHub]
    GH --> J[Jenkins: Build, Test, Push]
    J -->|images| DH[Docker Hub]
    J -->|new image tag| GH
    GH --> A[Argo CD]
    A -->|sync| K[k3s cluster]
    DH -->|pull| K
```

1. Code is pushed to GitHub and the Jenkins job is triggered manually.
2. **Build:** API and frontend images are built and tagged with the Jenkins build number.
3. **Test:** Node.js syntax check and `helm lint`.
4. **Push:** images are pushed to Docker Hub.
5. **Update Tag:** Jenkins commits the new tag to `helm/three-tier/values.yaml`.
6. Argo CD detects the commit and performs a rolling update. Automated sync, prune and self-heal are enabled.

Jenkins never deploys to the cluster directly. **Git is the single source of truth.**

Because Jenkins commits to `main`, run `git pull` before pushing your own changes.

<!--
## Screenshots

| Application | Jenkins Pipeline |
|---|---|
| ![Application](docs/screenshots/app.png) | ![Jenkins](docs/screenshots/jenkins.png) |

| Argo CD | Grafana Alert |
|---|---|
| ![Argo CD](docs/screenshots/argocd.png) | ![Grafana](docs/screenshots/grafana.png) |
-->

## Repository Structure

```
.
├── frontend/            # React app, Nginx config, Dockerfile
├── backend/             # Express API, init.sql, Dockerfile
├── terraform/           # AWS infrastructure
├── ansible/             # Server setup playbooks
├── helm/three-tier/     # Kubernetes Helm chart
├── argocd/app.yaml      # Argo CD Application
├── monitoring/          # Prometheus alert rules
├── docker-compose.yml   # Run all three tiers with Docker
└── Jenkinsfile          # CI pipeline
```

## Run Locally with Docker Compose

Runs all three tiers on any machine that has Docker, without Kubernetes.

```bash
echo "DB_PASSWORD='choose-a-password'" > .env
docker compose up -d --build
```

Open http://localhost:8081. The API is also available at http://localhost:3000/api/health. The `.env` file is listed in `.gitignore`. Database data is kept in the `pgdata` volume.

## Setup

### Prerequisites

AWS account, AWS CLI, Terraform 1.15 or newer, Git, an SSH client, and GitHub and Docker Hub accounts.

> If you fork this repository, change the S3 bucket name, repository URL and Docker Hub username.

### 1. Provision the infrastructure

Run from your own machine (PowerShell):

```powershell
aws login

aws s3api create-bucket --bucket <your-state-bucket> --region ap-south-1 `
  --create-bucket-configuration LocationConstraint=ap-south-1

ssh-keygen -t ed25519 -f $HOME\.ssh\three-tier-key

cd terraform
'my_ip = "<your-ip>/32"' | Set-Content -Encoding ascii terraform.tfvars
terraform init
terraform plan
terraform apply
```

### 2. Configure the server

```powershell
ssh -i $HOME\.ssh\three-tier-key ubuntu@$(terraform output -raw public_ip)
```

```bash
git clone https://github.com/natwar606-bit/three-tier-app-dev-project.git
cd three-tier-app-dev-project
sudo apt update && sudo apt install -y ansible
ansible-playbook ansible/setup.yml
ansible-playbook ansible/k3s.yml
ansible-playbook ansible/jenkins.yml
export KUBECONFIG=$HOME/.kube/config
```

Install Helm:

```bash
curl -fsSL -o get_helm.sh https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-4
bash get_helm.sh
```

### 3. Create the database secret

```bash
read -s -p "DB password: " DB_PASS; echo
kubectl create secret generic db-secret --from-literal=password="$DB_PASS"
```

### 4. Install Argo CD and deploy the application

```bash
kubectl create namespace argocd
kubectl apply -n argocd --server-side --force-conflicts \
  -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl apply -f argocd/app.yaml
```

### 5. Install monitoring

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm install monitoring prometheus-community/kube-prometheus-stack \
  -n monitoring --create-namespace \
  --set kubeControllerManager.enabled=false \
  --set kubeScheduler.enabled=false \
  --set kubeProxy.enabled=false \
  --set kubeEtcd.enabled=false
kubectl apply -f monitoring/alerts.yaml
```

### 6. Configure Jenkins

Add two "Username with password" credentials:

| ID | Value |
|---|---|
| `dockerhub` | Docker Hub username and access token |
| `github` | GitHub username and fine-grained token (Contents: read and write) |

Create a Pipeline job that reads `Jenkinsfile` from this repository, then select **Build Now**.

## Accessing the Services

No service port is opened to the internet. Everything is reached through SSH tunnels.

```powershell
ssh -i $HOME\.ssh\three-tier-key `
  -L 8081:127.0.0.1:80 -L 8080:localhost:8080 `
  -L 3000:localhost:3000 -L 8443:localhost:8443 `
  ubuntu@$(terraform output -raw public_ip)
```

| Service | URL | Extra command on the server |
|---|---|---|
| Application | http://localhost:8081 | none |
| Jenkins | http://localhost:8080 | none |
| Grafana | http://localhost:3000 | `kubectl port-forward -n monitoring svc/monitoring-grafana 3000:80` |
| Argo CD | https://localhost:8443 | `kubectl port-forward -n argocd svc/argocd-server 8443:443` |

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | API and database health |
| GET | `/api/bhav?item=` | List entries, with optional item filter |
| POST | `/api/bhav` | Add an entry |
| PUT | `/api/bhav/:id` | Update an entry |
| DELETE | `/api/bhav/:id` | Delete an entry |

Request body for POST and PUT:

```json
{ "item": "Elaichi", "rate": 2500, "party": "Test Party", "bhav_date": "2026-12-24" }
```

## Monitoring and Alerts

| Alert | Severity | Condition |
|---|---|---|
| `ApiReplicaDown` | critical | Fewer than 2 API pods available for 1 minute |
| `PodRestarting` | warning | A pod restarts more than 2 times in 10 minutes |

To test `ApiReplicaDown`, cordon the node and delete one API pod:

```bash
kubectl cordon <node-name>
kubectl delete $(kubectl get pods -l app=api -o name | head -1)
# Wait for the alert to fire, then restore
kubectl uncordon <node-name>
```

## Security

- No secrets, keys or Terraform state files are committed to Git.
- The database password is supplied through a Kubernetes Secret.
- The database is reachable only inside the cluster.
- The API container runs as a non-root user.
- The EC2 root volume is encrypted.
- The security group allows inbound SSH only, from the address set in `my_ip`.

## Limitations and Future Work

This is a learning project that runs on one server to keep costs low.

- Single node, so there is no high availability
- No automated database backups
- No HTTPS or user authentication
- No unit or integration tests
- Jenkins builds are not triggered automatically
- Argo CD and the monitoring stack are installed manually
- Alerts are not sent to any notification channel
- Future: AWS SSM instead of SSH, managed database (RDS), multi-node cluster

## Cleanup

The running server costs money. Stop it when not in use. To remove the infrastructure:

```powershell
cd terraform
terraform destroy
```

Delete the S3 state bucket only after `destroy` succeeds.

## Author

**Natwar** · [GitHub](https://github.com/natwar606-bit)
