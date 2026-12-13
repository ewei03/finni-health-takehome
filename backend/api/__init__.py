import os

from flask import Flask, jsonify, request


def create_app(test_config=None):
    """Application factory."""
    app = Flask(__name__, instance_relative_config=True)

    app.config.from_mapping(
        SECRET_KEY=os.environ.get("SECRET_KEY", "dev"),
    )
    # Load FLASK_* variables from the environment (e.g. FLASK_SECRET_KEY).
    app.config.from_prefixed_env()

    if test_config is not None:
        app.config.update(test_config)

    from . import routes

    app.register_blueprint(routes.bp)

    @app.errorhandler(404)
    def not_found(error):
        if request.path.startswith("/api/"):
            return jsonify(error="not found"), 404
        return error

    return app
