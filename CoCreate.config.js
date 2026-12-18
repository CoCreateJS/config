module.exports = {
    "organizationId": "",
    "key": "",
    "host": "",
    "sources": [
        {
            "array": "files",
            "object": {
                "name": "index.html",
                "path": "/docs/config",
                "pathname": "/docs/config/index.html",
                "src": "{{./docs/index.html}}",
                "host": [
                    "*"
                ],
                "directory": "config",
                "content-type": "{{content-type}}",
                "public": "true"
            }
        }
    ]
};