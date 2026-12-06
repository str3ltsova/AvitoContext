"use client";

import { cloneElement, isValidElement, type ReactNode } from "react";

const shortPreposition = /(^|[^\p{L}\p{N}])(в|к|с|у|о|об|от|до|по|на|за|из|под|над|для|без|при|про|во|ко|со)\s+(?=\S)/giu;

function bindShortPrepositions(node: ReactNode): ReactNode {
  if (typeof node === "string") {
    return node.replace(shortPreposition, "$1$2\u00a0");
  }

  if (Array.isArray(node)) {
    return node.map(bindShortPrepositions);
  }

  if (isValidElement<{ children?: ReactNode }>(node) && node.props.children !== undefined) {
    return cloneElement(node, {
      children: bindShortPrepositions(node.props.children),
    });
  }

  return node;
}

/** Не оставляет русские короткие предлоги на конце строки во всех текстах приложения. */
export function NoWidows({ children }: { children: ReactNode }) {
  return <>{bindShortPrepositions(children)}</>;
}
