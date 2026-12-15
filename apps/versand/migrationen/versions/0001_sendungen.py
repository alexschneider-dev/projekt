import sqlalchemy as sa
from alembic import op


revision = "0001"
down_revision = None


def upgrade():
    op.create_table(
        "sendungen",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("bestellung_id", sa.Uuid(), nullable=False, unique=True),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("erstellt_am", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("geaendert_am", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("status IN ('angelegt', 'versendet', 'zugestellt', 'storniert')", name="sendungsstatus"),
    )


def downgrade():
    op.drop_table("sendungen")
