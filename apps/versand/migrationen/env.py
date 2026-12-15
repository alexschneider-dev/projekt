from alembic import context

from versand.datenbank import datenbank, metadaten


with datenbank().connect() as verbindung:
    context.configure(connection=verbindung, target_metadata=metadaten)
    with context.begin_transaction():
        context.run_migrations()
