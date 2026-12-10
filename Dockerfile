FROM node:25-alpine

WORKDIR /app

# No dependencies to install: the server is zero-dependency and reads only public APIs.
COPY . .

USER node

ENV NODE_ENV=production
ENV AUTOCAT_MCP_DEBUG=0

# MCP over stdio (newline-delimited JSON-RPC 2.0). Glama and any client launch this.
CMD ["node", "index.js"]
