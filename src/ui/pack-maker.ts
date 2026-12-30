import type { AppStore } from "../app/store";
import { navigateTo } from "../app/router";
import {
  AUDIO_LICENSES,
  CATEGORY_IDS,
  type AudioLicense,
  type Category,
  type DialectEntry,
  type RegionId,
} from "../domain/types";
import {
  CATEGORY_LABELS,
  LICENSE_LABELS,
  LIMITS,
  MAX_AUDIO_BYTES,
  humanizePackError,
  validateDialectPack,
} from "../domain/entries";
import { MAX_CUSTOM_PACKS, MAX_ENTRIES_PER_PACK } from "../domain/custom-pack";
import { REGION_LIST, regionLabelList } from "../domain/regions";
import {
  buildCustomPackDraft,
  createPackNonce,
  makeUniqueEntryId,
  type PackSourceInput,
} from "../domain/pack-builder";
import { clear, h, icon, iconSpan } from "./dom";
import { showToast } from "./overlay";

type PendingAudio = {
  src: string;
  durationSec: number;
  fileName: string;
  bytes: number;
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result ?? "")));
    reader.addEventListener("error", () => reject(new Error("파일을 읽지 못했어요.")));
    reader.readAsDataURL(file);
  });
}

function audioMimeFor(file: File): "audio/mpeg" | "audio/ogg" | null {
  const name = file.name.toLowerCase();
  if (name.endsWith(".mp3") || file.type === "audio/mpeg" || file.type === "audio/mp3") return "audio/mpeg";
  if (name.endsWith(".ogg") || file.type === "audio/ogg") return "audio/ogg";
  return null;
}

function readAudioDuration(src: string): Promise<number> {
  return new Promise((resolve, reject) => {
    if (typeof Audio === "undefined") {
      reject(new Error("이 브라우저에서는 음원 길이를 확인할 수 없어요."));
      return;
    }
    const audio = new Audio();
    let settled = false;
    const finish = (error: Error | null, duration?: number): void => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      audio.removeAttribute("src");
      if (error) reject(error);
      else resolve(duration ?? NaN);
    };
    const timer = window.setTimeout(() => {
      finish(new Error("음원 길이를 확인하지 못했어요. 파일이 손상되지 않았는지 확인해 주세요."));
    }, 5000);
    audio.preload = "metadata";
    audio.addEventListener("loadedmetadata", () => finish(null, audio.duration));
    audio.addEventListener("error", () => {
      finish(new Error("음원 파일을 읽지 못했어요. mp3 또는 ogg 파일인지 확인해 주세요."));
    });
    audio.src = src;
  });
}

export function buildPackMakerPanel(store: AppStore): HTMLElement {
  const today = store.localDate();
  const nonce = createPackNonce();

  if (store.customPacks.length >= MAX_CUSTOM_PACKS) {
    return h(
      "section",
      { class: "teacher-panel maker-panel", "aria-labelledby": "maker-panel-title" },
      h(
        "div",
        { class: "panel-head" },
        h("h2", { id: "maker-panel-title" }, "교사 팩 제작 마법사"),
        h("p", {}, "JSON 없이 화면에서 우리 지역 말 팩을 만들 수 있어요."),
      ),
      h(
        "div",
        { class: "empty-card" },
        h("span", { class: "empty-card__icon", "aria-hidden": "true" }, icon("lock")),
        h("strong", {}, `교사 팩을 ${MAX_CUSTOM_PACKS}개까지 저장했어요.`),
        h("p", {}, "새 팩을 만들려면 쓰지 않는 팩을 먼저 지워 주세요."),
        h("a", { class: "btn btn-primary", href: "#/teacher?tab=pack" }, "저장된 팩 보러 가기"),
      ),
    );
  }

  let draftEntries: DialectEntry[] = [];
  let pendingAudio: PendingAudio | null = null;
  let sourceRowSeq = 0;

  const errorBox = h("div", { class: "error-panel", role: "alert", tabindex: "-1", hidden: true });
  const announceEl = h("p", { class: "sr-only", role: "status", "aria-live": "polite" });

  function clearErrors(): void {
    errorBox.hidden = true;
    clear(errorBox);
  }

  function friendlyError(error: string): string {
    return humanizePackError(error).replace(new RegExp(`^custom-${nonce}-(\\d+) `, "g"), "표현 $1 ");
  }

  function showErrors(title: string, errors: string[]): void {
    clear(errorBox);
    errorBox.hidden = false;
    errorBox.append(
      h("strong", {}, title),
      h("p", {}, "아래 내용을 고친 뒤 다시 시도해 주세요. 문제가 하나라도 있으면 저장하지 않아요."),
      h(
        "ul",
        {},
        ...errors.map((error) => h("li", {}, friendlyError(error))),
      ),
    );
    errorBox.focus({ preventScroll: false });
  }

  // ---------- 팩 기본 정보 ----------
  const titleInput = h("input", {
    id: "maker-title",
    class: "input",
    type: "text",
    maxlength: String(LIMITS.packTitle),
    autocomplete: "off",
    placeholder: "예: 우리 동네 어른들이 쓰는 말",
  });
  const descriptionInput = h("textarea", {
    id: "maker-description",
    class: "input textarea",
    rows: "3",
    maxlength: String(LIMITS.packDescription),
    placeholder: "어떤 자료를 바탕으로 누가 검토했는지 적어 주세요.",
  });

  const sourcesWrap = h("div", { class: "maker-sources" });
  const addSourceButton = h(
    "button",
    { type: "button", class: "btn btn-secondary btn-sm", onClick: () => addSourceRow() },
    iconSpan("plus", "btn-icon"),
    "출처 더하기",
  );

  function addSourceRow(): void {
    sourceRowSeq += 1;
    const rowSeq = sourceRowSeq;
    const titleId = `maker-source-${rowSeq}-title`;
    const publisherId = `maker-source-${rowSeq}-publisher`;
    const urlId = `maker-source-${rowSeq}-url`;
    const dateId = `maker-source-${rowSeq}-date`;
    const row = h(
      "fieldset",
      { class: "maker-source-row" },
      h(
        "legend",
        { class: "maker-source-row__legend" },
        h("span", {}, "출처"),
        h(
          "button",
          {
            type: "button",
            class: "btn btn-ghost btn-danger-text btn-sm",
            onClick: () => {
              if (sourcesWrap.querySelectorAll(".maker-source-row").length <= 1) return;
              row.remove();
              refreshSourceLabels();
              announceEl.textContent = "출처를 뺐어요.";
            },
          },
          iconSpan("trash", "btn-icon"),
          "빼기",
        ),
      ),
      h(
        "div",
        { class: "maker-grid maker-grid--source" },
        h(
          "div",
          { class: "form-field" },
          h("label", { class: "field-label", for: titleId }, "자료명"),
          h("input", {
            id: titleId,
            class: "input",
            type: "text",
            maxlength: String(LIMITS.sourceTitle),
            autocomplete: "off",
            placeholder: "예: 우리말샘",
          }),
        ),
        h(
          "div",
          { class: "form-field" },
          h("label", { class: "field-label", for: publisherId }, "기관"),
          h("input", {
            id: publisherId,
            class: "input",
            type: "text",
            maxlength: String(LIMITS.sourcePublisher),
            autocomplete: "off",
            placeholder: "예: 국립국어원",
          }),
        ),
        h(
          "div",
          { class: "form-field form-field--wide" },
          h("label", { class: "field-label", for: urlId }, "공개 주소 (선택)"),
          h("input", {
            id: urlId,
            class: "input",
            type: "url",
            inputmode: "url",
            autocomplete: "off",
            placeholder: "https://...",
          }),
        ),
        h(
          "div",
          { class: "form-field" },
          h("label", { class: "field-label", for: dateId }, "확인일"),
          h("input", {
            id: dateId,
            class: "input",
            type: "date",
            value: today,
          }),
        ),
      ),
    );
    sourcesWrap.appendChild(row);
    refreshSourceLabels();
    row.querySelector<HTMLInputElement>("input")?.focus();
  }

  function refreshSourceLabels(): void {
    const rows = [...sourcesWrap.querySelectorAll<HTMLElement>(".maker-source-row")];
    rows.forEach((row, index) => {
      const legend = row.querySelector<HTMLElement>(".maker-source-row__legend > span");
      if (legend) legend.textContent = `출처 ${index + 1}`;
      const remove = row.querySelector<HTMLButtonElement>(".maker-source-row__legend button");
      if (remove) {
        remove.disabled = rows.length <= 1;
        remove.setAttribute("aria-label", `출처 ${index + 1} 빼기`);
      }
    });
  }

  function readSources(): PackSourceInput[] {
    return [...sourcesWrap.querySelectorAll<HTMLElement>(".maker-source-row")].map((row) => {
      const inputs = [...row.querySelectorAll<HTMLInputElement>("input")];
      const [title = null, publisher = null, url = null, date = null] = inputs;
      return {
        title: title?.value ?? "",
        publisher: publisher?.value ?? "",
        url: url?.value ?? "",
        retrievedAt: date?.value ?? "",
      };
    });
  }

  // ---------- 표현 입력 ----------
  const categorySelect = h(
    "select",
    { id: "maker-category", class: "select" },
    ...CATEGORY_IDS.map((category) =>
      h("option", { value: category, selected: category === "daily" }, CATEGORY_LABELS[category]),
    ),
  );
  const primaryRegionSelect = h(
    "select",
    { id: "maker-primary-region", class: "select" },
    ...REGION_LIST.map((region) => h("option", { value: region.id }, region.name)),
  );
  const extraRegionsWrap = h("div", { class: "maker-region-checks" });
  const extraRegionInputs = new Map<RegionId, HTMLInputElement>();
  for (const region of REGION_LIST) {
    const input = h("input", {
      type: "checkbox",
      id: `maker-extra-region-${region.id}`,
      value: region.id,
    });
    extraRegionInputs.set(region.id, input);
    extraRegionsWrap.appendChild(
      h(
        "label",
        { class: "maker-region-check", for: input.id },
        input,
        h("span", { class: `pattern-dot pattern-dot--${region.id} pattern-dot--${region.pattern}`, "aria-hidden": "true" }),
        h("span", {}, region.name),
      ),
    );
  }

  function syncExtraRegions(): void {
    const primary = primaryRegionSelect.value as RegionId;
    for (const [regionId, input] of extraRegionInputs) {
      const isPrimary = regionId === primary;
      input.disabled = isPrimary;
      if (isPrimary) input.checked = false;
      const label = input.closest(".maker-region-check");
      label?.classList.toggle("is-disabled", isPrimary);
      label?.setAttribute("aria-disabled", String(isPrimary));
    }
    const maxExtras = 2;
    const checkedExtras = [...extraRegionInputs.values()].filter((input) => input.checked && !input.disabled);
    for (const input of extraRegionInputs.values()) {
      if (!input.disabled) input.disabled = checkedExtras.length >= maxExtras && !input.checked;
    }
  }
  primaryRegionSelect.addEventListener("change", () => syncExtraRegions());
  extraRegionsWrap.addEventListener("change", () => {
    // 방금 바뀐 체크 상태를 기준으로 3개 권역 제한을 다시 계산한다.
    const primary = primaryRegionSelect.value as RegionId;
    const checkedCount = [...extraRegionInputs.entries()].filter(
      ([regionId, input]) => regionId !== primary && input.checked,
    ).length;
    for (const [regionId, input] of extraRegionInputs) {
      const isPrimary = regionId === primary;
      input.disabled = isPrimary || (checkedCount >= 2 && !input.checked);
    }
  });

  const wordInput = h("input", {
    id: "maker-word",
    class: "input",
    type: "text",
    maxlength: String(LIMITS.word),
    autocomplete: "off",
    placeholder: "예: 그래이",
  });
  const standardInput = h("input", {
    id: "maker-standard",
    class: "input",
    type: "text",
    maxlength: String(LIMITS.standard),
    autocomplete: "off",
    placeholder: "예: 그래",
  });
  const exampleDialectInput = h("input", {
    id: "maker-example-dialect",
    class: "input",
    type: "text",
    maxlength: String(LIMITS.exampleDialect),
    autocomplete: "off",
    placeholder: "예: 그래이, 내일 또 보자.",
  });
  const exampleStandardInput = h("input", {
    id: "maker-example-standard",
    class: "input",
    type: "text",
    maxlength: String(LIMITS.exampleStandard),
    autocomplete: "off",
    placeholder: "예: 그래, 내일 또 보자. (표준어 뜻이 그대로 들어가야 해요)",
  });
  const cultureNoteInput = h("textarea", {
    id: "maker-culture-note",
    class: "input textarea",
    rows: "2",
    maxlength: String(LIMITS.cultureNote),
    placeholder: "언제, 어떤 상황에서 쓰는 말인지 적어 주세요.",
  });
  const hintInput = h("input", {
    id: "maker-hint",
    class: "input",
    type: "text",
    maxlength: String(LIMITS.hint),
    autocomplete: "off",
    placeholder: "선택. 지도 문제에서 보여 줄 짧은 힌트",
  });
  const reviewersInput = h("input", {
    id: "maker-reviewers",
    class: "input",
    type: "text",
    maxlength: "240",
    autocomplete: "off",
    placeholder: "예: 강원 지역 화자, 국어 교사 (쉼표로 구분)",
  });
  const reviewedAtInput = h("input", {
    id: "maker-reviewed-at",
    class: "input",
    type: "date",
    value: today,
    max: today,
  });
  const reviewNoteInput = h("input", {
    id: "maker-review-note",
    class: "input",
    type: "text",
    maxlength: String(LIMITS.reviewNote),
    autocomplete: "off",
    placeholder: "선택. 검수하면서 확인한 내용",
  });

  const audioFileInput = h("input", {
    id: "maker-audio-file",
    class: "input maker-file-input",
    type: "file",
    accept: ".mp3,.ogg,audio/mpeg,audio/ogg",
  });
  const audioStatus = h("p", { class: "maker-audio-status", "aria-live": "polite" }, "음원 없음 · 음원은 선택이에요.");
  const audioClearButton = h(
    "button",
    {
      type: "button",
      class: "btn btn-ghost btn-danger-text btn-sm",
      hidden: true,
      onClick: () => {
        pendingAudio = null;
        audioFileInput.value = "";
        audioStatus.textContent = "음원 없음 · 음원은 선택이에요.";
        audioClearButton.hidden = true;
        announceEl.textContent = "붙인 음원을 뺐어요.";
      },
    },
    iconSpan("trash", "btn-icon"),
    "붙인 음원 빼기",
  );
  const speakerCreditInput = h("input", {
    id: "maker-speaker-credit",
    class: "input",
    type: "text",
    maxlength: String(LIMITS.speakerCredit),
    autocomplete: "off",
    placeholder: "동의받은 표기만 (예: 제주 지역 화자)",
  });
  const licenseSelect = h(
    "select",
    { id: "maker-license", class: "select" },
    h("option", { value: "", selected: true }, "라이선스 선택"),
    ...AUDIO_LICENSES.map((license) => h("option", { value: license }, LICENSE_LABELS[license])),
  );

  audioFileInput.addEventListener("change", () => {
    void (async () => {
      const file = audioFileInput.files?.[0];
      if (!file) return;
      clearErrors();
      pendingAudio = null;
      audioClearButton.hidden = true;
      const mime = audioMimeFor(file);
      if (!mime) {
        audioFileInput.value = "";
        audioStatus.textContent = "음원 없음 · mp3 또는 ogg 파일만 넣을 수 있어요.";
        showErrors("음원을 붙이지 못했어요.", ["mp3 또는 ogg 파일만 넣을 수 있어요."]);
        return;
      }
      if (file.size > MAX_AUDIO_BYTES) {
        audioFileInput.value = "";
        const kb = Math.round(file.size / 1024);
        audioStatus.textContent = `음원 없음 · ${kb}KB는 너무 커요.`;
        showErrors("음원을 붙이지 못했어요.", [`음원 파일은 30KB 이하여야 해요. (현재 ${kb}KB)`]);
        return;
      }
      audioStatus.textContent = "음원 길이를 확인하고 있어요…";
      try {
        const raw = await readFileAsDataUrl(file);
        const base64 = raw.replace(/^data:[^;]*;base64,/, "");
        if (!base64) throw new Error("음원 데이터를 읽지 못했어요.");
        const src = `data:${mime};base64,${base64}`;
        const duration = await readAudioDuration(src);
        if (!Number.isFinite(duration) || duration <= 0) {
          throw new Error("음원 길이를 확인하지 못했어요.");
        }
        if (duration > 3) {
          throw new Error(`음원은 3초 이하여야 해요. (현재 ${duration.toFixed(1)}초)`);
        }
        const durationSec = Math.max(0.01, Math.floor(duration * 100) / 100);
        pendingAudio = {
          src,
          durationSec,
          fileName: file.name,
          bytes: file.size,
        };
        audioClearButton.hidden = false;
        audioStatus.textContent = `${file.name} · ${durationSec}초 · ${Math.max(1, Math.round(file.size / 1024))}KB를 붙일 준비를 했어요. 화자 표기와 라이선스를 확인해 주세요.`;
        announceEl.textContent = "음원을 붙일 준비를 했어요.";
      } catch (error) {
        pendingAudio = null;
        audioFileInput.value = "";
        audioStatus.textContent = "음원 없음 · 음원을 붙이지 못했어요.";
        showErrors("음원을 붙이지 못했어요.", [error instanceof Error ? error.message : "음원 파일을 읽지 못했어요."]);
      }
    })();
  });

  const draftList = h("div", { class: "maker-draft-list" });
  const draftCountEl = h("span", { class: "count-pill" }, `0 / ${MAX_ENTRIES_PER_PACK}`);
  const saveCountEl = h("p", { class: "maker-save-count" }, "저장할 표현 0개");

  function renderDraftList(): void {
    draftCountEl.textContent = `${draftEntries.length} / ${MAX_ENTRIES_PER_PACK}`;
    saveCountEl.textContent = `저장할 표현 ${draftEntries.length}개`;
    draftList.replaceChildren();
    if (draftEntries.length === 0) {
      draftList.appendChild(
        h(
          "div",
          { class: "empty-card" },
          h("span", { class: "empty-card__icon", "aria-hidden": "true" }, icon("book")),
          h("strong", {}, "아직 넣은 표현이 없어요."),
          h("p", {}, "위에서 표현을 하나씩 넣어 주세요. 넣을 때마다 형식·출처·검토·존중 표현을 바로 확인해요."),
        ),
      );
      return;
    }
    draftEntries.forEach((entry, index) => {
      draftList.appendChild(
        h(
          "article",
          { class: "maker-draft-item" },
          h(
            "div",
            { class: "maker-draft-item__main" },
            h("strong", { class: "maker-draft-item__word" }, entry.word),
            h("span", { class: "maker-draft-item__standard" }, entry.standard),
            h(
              "div",
              { class: "maker-draft-item__meta" },
              h("span", { class: "category-chip" }, CATEGORY_LABELS[entry.category]),
              h("span", { class: "category-chip" }, regionLabelList(entry.acceptedRegions)),
              entry.audio ? h("span", { class: "badge badge-soft" }, `음원 ${entry.audio.durationSec}초`) : null,
            ),
          ),
          h(
            "button",
            {
              type: "button",
              class: "btn btn-ghost btn-danger-text btn-sm",
              "aria-label": `${entry.word} 표현 빼기`,
              onClick: () => {
                draftEntries = draftEntries.filter((_, itemIndex) => itemIndex !== index);
                renderDraftList();
                announceEl.textContent = `${entry.word} 표현을 뺐어요.`;
              },
            },
            iconSpan("trash", "btn-icon"),
            "빼기",
          ),
        ),
      );
    });
  }

  function resetEntryFields(): void {
    wordInput.value = "";
    standardInput.value = "";
    exampleDialectInput.value = "";
    exampleStandardInput.value = "";
    cultureNoteInput.value = "";
    hintInput.value = "";
    for (const input of extraRegionInputs.values()) input.checked = false;
    syncExtraRegions();
    pendingAudio = null;
    audioFileInput.value = "";
    speakerCreditInput.value = "";
    licenseSelect.value = "";
    audioStatus.textContent = "음원 없음 · 음원은 선택이에요.";
    audioClearButton.hidden = true;
  }

  function buildCandidateEntry(): DialectEntry {
    const existingIds = [
      ...store.getEntries().map((entry) => entry.id),
      ...draftEntries.map((entry) => entry.id),
    ];
    const primary = primaryRegionSelect.value as RegionId;
    const acceptedRegions: RegionId[] = [primary];
    for (const region of REGION_LIST) {
      const input = extraRegionInputs.get(region.id);
      if (input?.checked && region.id !== primary && acceptedRegions.length < 3) {
        acceptedRegions.push(region.id);
      }
    }
    const reviewers = reviewersInput.value
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    const reviewNote = reviewNoteInput.value.trim();
    const hint = hintInput.value.trim();
    const licenseValue = licenseSelect.value;
    const hasAudioMeta =
      Boolean(pendingAudio) || speakerCreditInput.value.trim() !== "" || licenseValue !== "";
    const audio = pendingAudio
      ? {
          src: pendingAudio.src,
          durationSec: pendingAudio.durationSec,
          speakerCredit: speakerCreditInput.value.trim(),
          // 라이선스를 고르지 않았으면 빈 값을 그대로 넘겨 검증기가 오류로 알리게 한다.
          license: licenseValue as AudioLicense,
        }
      : hasAudioMeta
        ? {
            // 음원 파일 없이 메타만 적은 경우도 검증기가 경로·라이선스 오류로 알려 준다.
            src: "",
            durationSec: 0,
            speakerCredit: speakerCreditInput.value.trim(),
            license: licenseValue as AudioLicense,
          }
        : undefined;

    return {
      id: makeUniqueEntryId(nonce, draftEntries.length + 1, existingIds),
      word: wordInput.value.trim(),
      standard: standardInput.value.trim(),
      exampleDialect: exampleDialectInput.value.trim(),
      exampleStandard: exampleStandardInput.value.trim(),
      acceptedRegions,
      category: categorySelect.value as Category,
      cultureNote: cultureNoteInput.value.trim(),
      ...(hint ? { hint } : {}),
      sources: [],
      review: {
        reviewers,
        reviewedAt: reviewedAtInput.value,
        ...(reviewNote ? { note: reviewNote } : {}),
      },
      reviewStatus: "reviewed",
      ...(audio ? { audio } : {}),
    };
  }

  const addEntryButton = h(
    "button",
    { type: "submit", class: "btn btn-primary btn-lg" },
    iconSpan("plus", "btn-icon"),
    "이 표현 넣기",
  );

  const entryForm = h(
    "form",
    {
      class: "maker-entry-form",
      novalidate: true,
      onSubmit: (event: Event) => {
        event.preventDefault();
        clearErrors();
        if (draftEntries.length >= MAX_ENTRIES_PER_PACK) {
          showErrors("표현을 더 넣지 못했어요.", [`교사 팩에는 표현을 ${MAX_ENTRIES_PER_PACK}개까지 넣을 수 있어요.`]);
          return;
        }
        const candidate = buildCandidateEntry();
        const raw = buildCustomPackDraft({
          nonce,
          today,
          title: titleInput.value,
          description: descriptionInput.value,
          sources: readSources(),
          entries: [...draftEntries, candidate],
          existingPackIds: [],
        });
        const existingIds = [
          ...store.getEntries().map((entry) => entry.id),
          ...draftEntries.map((entry) => entry.id),
        ];
        const result = validateDialectPack(raw, { kind: "custom", today, existingIds });
        if (!result.ok) {
          showErrors("표현을 넣지 못했어요.", result.errors);
          return;
        }
        const added = result.pack.entries[result.pack.entries.length - 1];
        if (!added) {
          showErrors("표현을 넣지 못했어요.", ["표현을 확인하지 못했어요. 다시 시도해 주세요."]);
          return;
        }
        draftEntries = [...draftEntries, added];
        clearErrors();
        resetEntryFields();
        renderDraftList();
        announceEl.textContent = `‘${added.word}’ 표현을 넣었어요.`;
        wordInput.focus();
      },
    },
    h("h3", { class: "maker-subheading" }, "표현 넣기"),
    h(
      "div",
      { class: "maker-grid" },
      h(
        "div",
        { class: "form-field" },
        h("label", { class: "field-label", for: "maker-word" }, "지역 말"),
        wordInput,
        h("p", { class: "field-help" }, `20자 이하 · 예문에 이 표기가 들어가면 더 좋아요.`),
      ),
      h(
        "div",
        { class: "form-field" },
        h("label", { class: "field-label", for: "maker-standard" }, "표준어 뜻"),
        standardInput,
        h("p", { class: "field-help" }, "40자 이하 · 표준어 예문에 그대로 들어가야 해요."),
      ),
      h(
        "div",
        { class: "form-field form-field--wide" },
        h("label", { class: "field-label", for: "maker-example-dialect" }, "지역 말 예문"),
        exampleDialectInput,
        h("p", { class: "field-help" }, "60자 이하 · 학생이 읽어도 자연스러운 문장으로 써 주세요."),
      ),
      h(
        "div",
        { class: "form-field form-field--wide" },
        h("label", { class: "field-label", for: "maker-example-standard" }, "표준어 예문"),
        exampleStandardInput,
        h("p", { class: "field-help" }, "60자 이하 · 표준어 뜻이 그대로 들어가야 빈칸 문제를 만들 수 있어요."),
      ),
      h(
        "div",
        { class: "form-field" },
        h("label", { class: "field-label", for: "maker-category" }, "분류"),
        categorySelect,
      ),
      h(
        "div",
        { class: "form-field" },
        h("label", { class: "field-label", for: "maker-primary-region" }, "주로 쓰는 지역 (대표)"),
        primaryRegionSelect,
      ),
      h(
        "div",
        { class: "form-field form-field--full" },
        h("span", { class: "field-label" }, "함께 쓰는 지역 (선택, 최대 2곳)"),
        extraRegionsWrap,
        h("p", { class: "field-help" }, "확실한 곳만 골라 주세요. 대표 지역은 도감 칸을 정하는 데 쓰여요."),
      ),
      h(
        "div",
        { class: "form-field form-field--full" },
        h("label", { class: "field-label", for: "maker-culture-note" }, "문화 메모"),
        cultureNoteInput,
        h("p", { class: "field-help" }, "100자 이하 · 언제 쓰는 말인지, 어떤 생활이 담겼는지 적어 주세요."),
      ),
      h(
        "div",
        { class: "form-field form-field--wide" },
        h("label", { class: "field-label", for: "maker-hint" }, "힌트 (선택)"),
        hintInput,
        h("p", { class: "field-help" }, "80자 이하 · 지도 문제에서 보여 줘요."),
      ),
      h(
        "div",
        { class: "form-field" },
        h("label", { class: "field-label", for: "maker-reviewers" }, "검토자"),
        reviewersInput,
        h("p", { class: "field-help" }, "역할 중심으로 1~4명, 쉼표로 구분해요."),
      ),
      h(
        "div",
        { class: "form-field" },
        h("label", { class: "field-label", for: "maker-reviewed-at" }, "검토일"),
        reviewedAtInput,
      ),
      h(
        "div",
        { class: "form-field form-field--wide" },
        h("label", { class: "field-label", for: "maker-review-note" }, "검토 메모 (선택)"),
        reviewNoteInput,
      ),
    ),
    h(
      "div",
      { class: "maker-audio-box" },
      h("h4", { class: "maker-audio-title" }, "음원 붙이기 (선택)"),
      h(
        "p",
        { class: "inline-note" },
        iconSpan("info", "inline-note__icon"),
        "화자 동의와 라이선스를 확인한 mp3·ogg만 붙여 주세요. 3초 이하·30KB 이하 파일만 저장되며, TTS·합성음은 넣지 않아요. 붙인 음원은 팩 JSON에 함께 담겨 다른 기기로 옮길 수 있어요.",
      ),
      h(
        "div",
        { class: "maker-grid" },
        h(
          "div",
          { class: "form-field form-field--wide" },
          h("label", { class: "field-label", for: "maker-audio-file" }, "음원 파일"),
          audioFileInput,
          audioStatus,
          h("div", { class: "maker-audio-clear" }, audioClearButton),
        ),
        h(
          "div",
          { class: "form-field" },
          h("label", { class: "field-label", for: "maker-speaker-credit" }, "화자 표기"),
          speakerCreditInput,
        ),
        h(
          "div",
          { class: "form-field" },
          h("label", { class: "field-label", for: "maker-license" }, "음원 라이선스"),
          licenseSelect,
        ),
      ),
    ),
    h(
      "div",
      { class: "maker-form-actions" },
      addEntryButton,
    ),
  );

  // ---------- 저장 ----------
  const saveButton = h(
    "button",
    {
      type: "button",
      class: "btn btn-primary btn-lg",
      onClick: () => {
        clearErrors();
        if (draftEntries.length === 0) {
          showErrors("팩을 저장하지 못했어요.", ["교사 팩에는 표현이 1개 이상 있어야 해요."]);
          return;
        }
        const raw = buildCustomPackDraft({
          nonce,
          today,
          title: titleInput.value,
          description: descriptionInput.value,
          sources: readSources(),
          entries: draftEntries,
          existingPackIds: [store.builtinPack.packId, ...store.customPacks.map((pack) => pack.packId)],
        });
        const result = store.importCustomPack(raw);
        if (!result.ok) {
          showErrors("팩을 저장하지 못했어요.", result.errors);
          return;
        }
        showToast(`‘${result.pack.title}’ 팩을 저장했어요. 말 사전과 퀴즈에 바로 반영돼요.`);
        navigateTo("#/teacher?tab=pack");
      },
    },
    iconSpan("check", "btn-icon"),
    "팩 저장하고 목록으로",
  );

  addSourceRow();
  syncExtraRegions();
  renderDraftList();

  return h(
    "section",
    { class: "teacher-panel maker-panel", "aria-labelledby": "maker-panel-title" },
    h(
      "div",
      { class: "panel-head" },
      h("p", { class: "eyebrow" }, "JSON 없이 만들기"),
      h("h2", { id: "maker-panel-title" }, "교사 팩 제작 마법사"),
      h(
        "p",
        {},
        "팩 정보와 출처를 적고, 표현을 하나씩 넣어 우리 지역 말 팩을 만들어요. 저장한 팩은 이 기기의 ‘교사 추가 팩’으로 등록되고, JSON으로 내보내 다른 기기에도 옮길 수 있어요.",
      ),
    ),
    h(
      "p",
      { class: "inline-note" },
      iconSpan("info", "inline-note__icon"),
      "검토자에는 실제로 내용을 확인한 사람의 역할을 적어 주세요. 확인하지 않은 사람을 검토자로 적으면 안 돼요. 저장한 팩에는 ‘교사 추가 팩’ 배지가 붙고, 내장 예시 데이터와 구분돼요.",
    ),
    errorBox,
    announceEl,
    h(
      "section",
      { class: "maker-section card", "aria-labelledby": "maker-base-title" },
      h("h3", { id: "maker-base-title", class: "maker-subheading" }, "1. 팩 정보와 출처"),
      h(
        "div",
        { class: "maker-grid" },
        h(
          "div",
          { class: "form-field form-field--wide" },
          h("label", { class: "field-label", for: "maker-title" }, "팩 제목"),
          titleInput,
          h("p", { class: "field-help" }, "60자 이하"),
        ),
        h(
          "div",
          { class: "form-field form-field--full" },
          h("label", { class: "field-label", for: "maker-description" }, "팩 설명"),
          descriptionInput,
          h("p", { class: "field-help" }, "240자 이하 · 어떤 자료를 바탕으로 누가 검토했는지 적어 주세요."),
        ),
      ),
      h(
        "div",
        { class: "maker-sources-head" },
        h("h4", { class: "maker-audio-title" }, "출처 (1개 이상)"),
        addSourceButton,
      ),
      sourcesWrap,
    ),
    h(
      "section",
      { class: "maker-section card", "aria-labelledby": "maker-entry-title" },
      h("h3", { id: "maker-entry-title", class: "maker-subheading" }, "2. 표현 넣기"),
      entryForm,
    ),
    h(
      "section",
      { class: "maker-section card", "aria-labelledby": "maker-draft-title" },
      h(
        "div",
        { class: "maker-draft-head" },
        h("h3", { id: "maker-draft-title", class: "maker-subheading" }, "3. 넣은 표현 확인하고 저장"),
        draftCountEl,
      ),
      draftList,
      h(
        "div",
        { class: "maker-save-bar" },
        saveCountEl,
        saveButton,
      ),
      store.builtinPack.isSample
        ? h(
            "p",
            { class: "sample-footnote" },
            iconSpan("info", "sample-footnote__icon"),
            "내장 예시 표현과 겹치지 않는 새 표현만 넣을 수 있어요. 실제 수업에 쓰기 전에는 지역 화자·국어 교사의 검수를 거친 내용인지 다시 확인해 주세요.",
          )
        : null,
    ),
  );
}
