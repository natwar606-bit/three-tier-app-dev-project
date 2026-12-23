pipeline {
  agent any
  options { disableConcurrentBuilds() }
  environment {
    DOCKERHUB = credentials('dockerhub')
    KUBECONFIG = '/var/lib/jenkins/.kube/config'
  }
  stages {
    stage('Build') {
      steps {
        sh 'docker build -t $DOCKERHUB_USR/three-tier-api:$BUILD_NUMBER backend'
        sh 'docker build -t $DOCKERHUB_USR/three-tier-web:$BUILD_NUMBER frontend'
      }
    }
    stage('Test') {
      steps {
        sh 'docker run --rm $DOCKERHUB_USR/three-tier-api:$BUILD_NUMBER node --check server.js'
        sh 'helm lint helm/three-tier'
      }
    }
    stage('Push') {
      steps {
        sh 'echo "$DOCKERHUB_PSW" | docker login -u "$DOCKERHUB_USR" --password-stdin'
        sh 'docker push $DOCKERHUB_USR/three-tier-api:$BUILD_NUMBER'
        sh 'docker push $DOCKERHUB_USR/three-tier-web:$BUILD_NUMBER'
      }
    }
    stage('Deploy') {
      steps {
        sh 'helm upgrade --install app helm/three-tier --set apiImage=$DOCKERHUB_USR/three-tier-api:$BUILD_NUMBER --set webImage=$DOCKERHUB_USR/three-tier-web:$BUILD_NUMBER --wait --timeout 5m'
        sh 'kubectl get pods'
      }
    }
  }
  post {
    always { sh 'docker logout' }
  }
}