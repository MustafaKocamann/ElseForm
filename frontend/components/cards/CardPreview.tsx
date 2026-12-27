import Image from "next/image";
import { BookmarkButton } from "./BookmarkButton";
import { useState } from "react";
import {
  categories,
  type AuthorCard,
  type Preview,
  type PhotoMetadata,
} from "../../lib/types";

type PhotoProps = {
  src: string;
  metadata: PhotoMetadata;
  preview?: boolean;
  first?: boolean;
  onResult?: (loaded: boolean) => void;
};

// Every submission has the same address, so the number loads a replaced photo.
export function submittedPhoto(card: AuthorCard) {
  return card.photo + "?v=" + card.submission;
}

export function Photo(props: PhotoProps) {
  return <PhotoContent key={props.src} {...props} />;
}

function PhotoContent({
  src,
  metadata,
  preview = false,
  first = false,
  onResult,
}: PhotoProps) {
  const [failed, setFailed] = useState(false);
  const alt = metadata.photo_equivalent ? "" : (metadata.photo_alt ?? "");
  return failed ? (
    <span className="grid aspect-[4/3] place-items-center rounded-photo bg-muted text-meta">
      Fotoğraf yüklenemedi{alt && " · " + alt}
    </span>
  ) : (
    <Image
      unoptimized
      src={src}
      width={720}
      height={540}
      loading={first ? "eager" : "lazy"}
      alt={alt}
      className={`w-full rounded-photo ${preview ? "aspect-[4/3] object-cover" : "h-auto object-contain"}`}
      onLoad={
        onResult &&
        (({ currentTarget }) => {
          // next/image also reports a load when a broken photo finished early.
          if (currentTarget.naturalWidth > 0) onResult(true);
        })
      }
      onError={() => {
        setFailed(true);
        onResult?.(false);
      }}
    />
  );
}

export function CardPreview({
  card,
  first,
  onOpen,
  announce,
}: {
  card: Preview;
  first: boolean;
  onOpen: () => void;
  announce: (message: string) => void;
}) {
  return (
    <article className="relative min-w-0 bg-card p-4">
      <Photo src={card.photo} metadata={card} preview first={first} />
      <div className="mt-4 flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-[1_1_12rem]">
          <p className="text-meta text-muted-foreground">
            {categories[card.category]} · {card.author}
          </p>
          <h2 className="mt-1 font-serif text-card-title">
            <a
              id={"card-" + card.id}
              className="inline-flex min-h-11 items-center after:absolute after:inset-0"
              href={"/cards/" + card.id}
              onClick={(event) => {
                if (
                  event.metaKey ||
                  event.ctrlKey ||
                  event.altKey ||
                  event.shiftKey ||
                  event.button !== 0
                )
                  return;
                event.preventDefault();
                onOpen();
              }}
            >
              {card.title}
            </a>
          </h2>
        </div>
        <BookmarkButton card={card} announce={announce} />
      </div>
    </article>
  );
}
