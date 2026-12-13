import os

from flask import Flask, jsonify, request


def create_app(test_config=None):
    """Application factory."""
    app = Flask(__name__, instance_relative_config=True)

    app.config.from_mapping(
        SECRET_KEY=os.environ.get("SECRET_KEY", "dev"),
        DATABASE=os.path.join(app.instance_path, "patients.sqlite"),
    )
    # Load FLASK_* variables from the environment (e.g. FLASK_SECRET_KEY).
    app.config.from_prefixed_env()

    if test_config is not None:
        app.config.update(test_config)

    from . import db, patients, routes, seed

    db.init_app(app)
    app.cli.add_command(seed.seed_command)
    app.register_blueprint(routes.bp)
    app.register_blueprint(patients.bp)

    @app.errorhandler(404)
    def not_found(error):
        if request.path.startswith("/api/"):
            return jsonify(error="not found"), 404
        return error

    return app
