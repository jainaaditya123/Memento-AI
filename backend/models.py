
from datetime import datetime

from sqlalchemy import (
    String,
    Integer,
    Float,
    DateTime,
    ForeignKey,
    Table,
    Column,
    JSON,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


# --------------------------------------------------
# PHOTO-ALBUM MANY-TO-MANY RELATIONSHIP
# --------------------------------------------------

photo_album = Table(
    "photo_album",
    Base.metadata,
    Column(
        "photo_id",
        Integer,
        ForeignKey("photos.id", ondelete="CASCADE"),
        primary_key=True
    ),
    Column(
        "album_id",
        Integer,
        ForeignKey("albums.id", ondelete="CASCADE"),
        primary_key=True
    )
)


# --------------------------------------------------
# PHOTOS TABLE
# --------------------------------------------------

class Photo(Base):
    __tablename__ = "photos"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    filename: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        nullable=False,
        index=True
    )

    original_name: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    file_path: Mapped[str] = mapped_column(
        String(500),
        nullable=False
    )

    mime_type: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    size_bytes: Mapped[int] = mapped_column(
        Integer,
        default=0
    )

    width: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True
    )

    height: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True
    )

    captured_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True,
        index=True
    )

    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False
    )

    metadata_json: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True
    )

    # Relationships
    face_embeddings: Mapped[list["FaceEmbedding"]] = relationship(
        back_populates="photo",
        cascade="all, delete-orphan"
    )

    albums: Mapped[list["Album"]] = relationship(
        secondary=photo_album,
        back_populates="photos"
    )


# --------------------------------------------------
# PEOPLE TABLE
# --------------------------------------------------

class Person(Base):
    __tablename__ = "people"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    name: Mapped[str] = mapped_column(
        String(150),
        default="Unknown Person",
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False
    )

    face_embeddings: Mapped[list["FaceEmbedding"]] = relationship(
        back_populates="person"
    )


# --------------------------------------------------
# FACE EMBEDDINGS TABLE
# --------------------------------------------------

class FaceEmbedding(Base):
    __tablename__ = "face_embeddings"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    photo_id: Mapped[int] = mapped_column(
        ForeignKey("photos.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    person_id: Mapped[int | None] = mapped_column(
        ForeignKey("people.id", ondelete="SET NULL"),
        nullable=True,
        index=True
    )

    embedding: Mapped[list] = mapped_column(
        JSON,
        nullable=False
    )

    bounding_box: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False
    )

    photo: Mapped["Photo"] = relationship(
        back_populates="face_embeddings"
    )

    person: Mapped["Person | None"] = relationship(
        back_populates="face_embeddings"
    )


# --------------------------------------------------
# ALBUMS TABLE
# --------------------------------------------------

class Album(Base):
    __tablename__ = "albums"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    title: Mapped[str] = mapped_column(
        String(200),
        nullable=False
    )

    album_type: Mapped[str] = mapped_column(
        String(50),
        default="smart",
        nullable=False
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False
    )

    photos: Mapped[list["Photo"]] = relationship(
        secondary=photo_album,
        back_populates="albums"
    )
