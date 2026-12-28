# Cloud Monitor

**Cloud Infrastructure Monitoring Platform** is a two-service project for learning Docker and Kubernetes. The goal is to build two images, connect the services by name, and see how one backend can serve two frontend replicas.

## How it works

- **Frontend** uses HTML, CSS and vanilla JavaScript. Nginx serves the dashboard on port 80 and forwards `/api/` requests to `http://backend:5000`.
- **Backend** uses Node.js and Express on port 5000. The built-in `os` and `fs` modules read system information. Express is the only direct package dependency.
- The browser refreshes every five seconds. **Refresh** requests a new reading immediately. Usage bars are green below 70%, yellow from 70% to below 90%, and red at 90% or above.

## Files

```text
backend/
  server.js  package.json  package-lock.json  Dockerfile  .dockerignore
frontend/
  index.html  style.css  script.js  nginx.conf  Dockerfile  .dockerignore
k8s/
  backend-deployment.yaml   backend-service.yaml
  frontend-deployment.yaml  frontend-service.yaml
docker-compose.yml
.gitignore
README.md
```

## API

| Request | Response |
| --- | --- |
| `GET /api/health` | `{"ok":true}` when Express is reachable |
| `GET /api/metrics` | CPU, memory, disk, uptime and server information |

`cpu`, `ram` and `disk` are percentages. `uptime` is in seconds. Memory and disk sizes use bytes, and the dashboard displays GiB. An unavailable value is `null` in JSON and a dash on the dashboard.

CPU usage compares idle and total CPU time one second apart. The first reading needs two samples. Memory uses available RAM on Linux when possible and free RAM otherwise. Disk usage measures the filesystem containing the backend and counts space unavailable to the process as used.

**Container limits** affect what the API can see. The hostname may identify a container or pod. CPU, RAM, disk and uptime readings can reflect a Linux VM or its filesystem and may differ from the physical computer.

## Future Docker commands

These commands are for later use from the project root. Use Docker with Linux containers. Make sure ports 8080 and 5000 are available before starting this version.

```sh
docker compose up --build -d
docker compose ps
```

Open [Cloud Monitor](http://localhost:8080), [health](http://localhost:5000/api/health) or [metrics](http://localhost:5000/api/metrics). Compose binds both ports to the local computer. To stop this version later, use `docker compose down`.

To build the two version 2.0 images separately for Linux AMD64 and publish them after testing, use the following commands. They leave the older tags unchanged.

```sh
docker build --platform linux/amd64 -t mohammedansari01/cloud-monitor-backend:2.0 ./backend
docker build --platform linux/amd64 -t mohammedansari01/cloud-monitor-frontend:2.0 ./frontend
docker login
docker push mohammedansari01/cloud-monitor-backend:2.0
docker push mohammedansari01/cloud-monitor-frontend:2.0
```

## Future Kubernetes deployment

After the images are available to your cluster, confirm the intended context and use a namespace where these resource names are free.

```sh
kubectl config current-context
kubectl apply -f k8s/
kubectl get deployments,pods,services
kubectl logs deployment/backend-deployment
```

The `backend` ClusterIP Service routes internal requests to one API pod. The `frontend-service` NodePort routes traffic to two Nginx pods. On a trusted network, open `http://NODE_IP:30080` using the node's address. Keep the unauthenticated dashboard off the public internet.
