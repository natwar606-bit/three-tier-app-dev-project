pipeline {
  agent any
  options { disableConcurrentBuilds() }
  environment {
    DOCKERHUB = credentials('dockerhub')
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
    stage('Update Tag') {
      steps {
        withCredentials([usernamePassword(credentialsId: 'github', usernameVariable: 'GH_USER', passwordVariable: 'GH_TOKEN')]) {
          sh '''
            sed -i "s|^apiImage:.*|apiImage: $DOCKERHUB_USR/three-tier-api:$BUILD_NUMBER|" helm/three-tier/values.yaml
            sed -i "s|^webImage:.*|webImage: $DOCKERHUB_USR/three-tier-web:$BUILD_NUMBER|" helm/three-tier/values.yaml
            git config user.name jenkins
            git config user.email jenkins@localhost
            git add helm/three-tier/values.yaml
            git commit -m "Deploy build $BUILD_NUMBER"
            git -c credential.helper='!f() { echo username=$GH_USER; echo password=$GH_TOKEN; }; f' push origin HEAD:main
          '''
        }
      }
    }
  }
  post {
    always { sh 'docker logout' }
  }
}