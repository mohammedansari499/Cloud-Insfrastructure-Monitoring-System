FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html style.css script.js /usr/share/nginx/html/
EXPOSE 80
HEALTHCHECK CMD wget -qO /dev/null http://127.0.0.1/ || exit 1
