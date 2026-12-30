import { copyToClipboard } from '../../../components/copy.js';
import { INSTAGRAM_CAPTION_LIMIT, MAX_DUPLICATE_CHIPS, YOUTUBE_TITLE_LIMIT, computeCaptionStats } from './counter.js';

const TOOL_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/></svg>';

function formatNum(value) {
  return Number(value).toLocaleString('en-US');
}

export default {
  id: 'caption-hashtag-counter',
  name: 'Caption and Hashtag Counter',
  category: 'creator',
  description: 'Count characters, words, lines and hashtags live. Check Instagram caption (2,200) and YouTube title (100) limits and spot duplicate hashtags — 100% on your device.',
  keywords: ['caption', 'hashtag', 'counter', 'instagram', 'youtube', 'title', 'character count', 'word count', 'duplicate hashtags', 'social media', 'creator'],
  icon: TOOL_ICON,
  render(container) {
    let destroyed = false;
    let lastStats = computeCaptionStats('');

    const root = document.createElement('div');
    root.className = 'caption-counter';

    // Editor group: textarea + Copy/Clear
    const editorGroup = document.createElement('div');
    editorGroup.className = 'stack caption-counter-editor';

    const textField = document.createElement('div');
    textField.className = 'field';
    const textLabel = document.createElement('label');
    textLabel.className = 'field-label';
    textLabel.htmlFor = 'caption-counter-input';
    textLabel.textContent = 'Caption, title or hashtags';

    const textArea = document.createElement('textarea');
    textArea.id = 'caption-counter-input';
    textArea.className = 'textarea caption-counter-textarea';
    textArea.rows = 10;
    textArea.placeholder = 'Paste or type your Instagram caption or YouTube title here...\n\nAdd #hashtags anywhere to count them and check for duplicates.';

    const privacyHint = document.createElement('p');
    privacyHint.className = 'muted caption-counter-hint';
    privacyHint.textContent = 'Counts update live as you type. Runs 100% on your device — your text is never uploaded or sent anywhere.';
    textField.append(textLabel, textArea, privacyHint);

    const actionsRow = document.createElement('div');
    actionsRow.className = 'row caption-counter-actions';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn btn-primary caption-counter-copy-btn';
    copyBtn.textContent = 'Copy text';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost caption-counter-clear-btn';
    clearBtn.textContent = 'Clear';
    clearBtn.disabled = true;

    actionsRow.append(copyBtn, clearBtn);
    editorGroup.append(textField, actionsRow);

    // Live stat cards (reuses shared .stats-grid / .stat-card classes)
    const statsGrid = document.createElement('div');
    statsGrid.className = 'stats-grid caption-counter-stats';
    statsGrid.setAttribute('aria-label', 'Live text counts');

    const statDefs = [
      ['chars', 'Characters'],
      ['words', 'Words'],
      ['lines', 'Lines'],
      ['hashtags', 'Hashtags']
    ];
    const statEls = {};
    for (const [key, label] of statDefs) {
      const card = document.createElement('div');
      card.className = 'stat-card caption-counter-stat-card';
      const val = document.createElement('span');
      val.className = 'stat-value caption-counter-stat-value';
      val.textContent = '0';
      val.id = `caption-counter-stat-${key}`;
      const lbl = document.createElement('span');
      lbl.className = 'stat-label muted';
      lbl.textContent = label;
      card.append(val, lbl);
      statsGrid.appendChild(card);
      statEls[key] = val;
    }

    // Platform limit cards
    const limitsGrid = document.createElement('div');
    limitsGrid.className = 'caption-counter-limits';
    limitsGrid.setAttribute('role', 'group');
    limitsGrid.setAttribute('aria-label', 'Platform character limits');

    function makeLimitCard(platformLabel, limit, descId) {
      const card = document.createElement('div');
      card.className = 'caption-counter-limit-card';

      const head = document.createElement('div');
      head.className = 'caption-counter-limit-head';
      const title = document.createElement('span');
      title.className = 'caption-counter-limit-title';
      title.textContent = platformLabel;
      const badge = document.createElement('span');
      badge.className = 'badge caption-counter-limit-badge';
      badge.textContent = `${formatNum(limit)} max`;
      head.append(title, badge);

      const valueRow = document.createElement('div');
      valueRow.className = 'caption-counter-limit-value-row';
      const value = document.createElement('span');
      value.className = 'caption-counter-remaining';
      value.textContent = formatNum(limit);
      const valueLabel = document.createElement('span');
      valueLabel.className = 'muted caption-counter-remaining-label';
      valueLabel.textContent = 'characters remaining';
      valueRow.append(value, valueLabel);

      const usage = document.createElement('p');
      usage.className = 'muted caption-counter-usage';
      usage.textContent = `0 / ${formatNum(limit)} characters used`;

      const track = document.createElement('div');
      track.className = 'progress-track caption-counter-track';
      track.setAttribute('role', 'progressbar');
      track.setAttribute('aria-label', `${platformLabel} characters`);
      track.setAttribute('aria-valuemin', '0');
      track.setAttribute('aria-valuemax', String(limit));
      track.setAttribute('aria-valuenow', '0');
      if (descId) track.setAttribute('aria-describedby', descId);
      const fill = document.createElement('div');
      fill.className = 'progress-fill caption-counter-fill';
      track.appendChild(fill);

      card.append(head, valueRow, usage, track);
      return { card, badge, value, valueLabel, usage, track, fill };
    }

    const igCard = makeLimitCard('Instagram caption', INSTAGRAM_CAPTION_LIMIT, 'caption-counter-status');
    const ytCard = makeLimitCard('YouTube title', YOUTUBE_TITLE_LIMIT, 'caption-counter-status');
    limitsGrid.append(igCard.card, ytCard.card);

    // Hashtag summary + duplicate warning
    const hashtagPanel = document.createElement('div');
    hashtagPanel.className = 'stack caption-counter-hashtags';

    const tagSummaryCard = document.createElement('div');
    tagSummaryCard.className = 'caption-counter-tag-summary';
    const tagSummaryHead = document.createElement('div');
    tagSummaryHead.className = 'caption-counter-tag-summary-head';
    const tagSummaryTitle = document.createElement('span');
    tagSummaryTitle.className = 'caption-counter-limit-title';
    tagSummaryTitle.textContent = 'Hashtag summary';
    const tagSummaryText = document.createElement('span');
    tagSummaryText.className = 'muted caption-counter-tag-summary-text';
    tagSummaryText.textContent = 'No hashtags yet';
    tagSummaryHead.append(tagSummaryTitle, tagSummaryText);

    const tagSummaryHint = document.createElement('p');
    tagSummaryHint.className = 'muted caption-counter-hint';
    tagSummaryHint.textContent = 'Hashtags count toward your character total. Case doesn\'t matter — #Travel and #travel are treated as duplicates.';
    tagSummaryCard.append(tagSummaryHead, tagSummaryHint);

    const dupBox = document.createElement('div');
    dupBox.className = 'alert caption-counter-warning caption-counter-dup-box';
    dupBox.setAttribute('role', 'status');
    dupBox.setAttribute('aria-live', 'polite');
    dupBox.hidden = true;

    const dupTitle = document.createElement('strong');
    dupTitle.className = 'caption-counter-dup-title';
    const dupText = document.createElement('p');
    dupText.className = 'caption-counter-dup-text';
    const dupChips = document.createElement('div');
    dupChips.className = 'caption-counter-dup-chips';
    dupBox.append(dupTitle, dupText, dupChips);

    hashtagPanel.append(tagSummaryCard, dupBox);

    // Status alert (limits + action feedback)
    const status = document.createElement('div');
    status.id = 'caption-counter-status';
    status.className = 'alert caption-counter-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    function setStatus(message, kind = 'info') {
      if (kind === 'error') {
        status.className = 'alert alert-error caption-counter-status';
      } else if (kind === 'warning') {
        status.className = 'alert caption-counter-warning caption-counter-status';
      } else if (kind === 'success') {
        status.className = 'alert alert-success caption-counter-status';
      } else {
        status.className = 'alert caption-counter-status';
      }
      status.textContent = message;
    }

    function renderLimitCard(cardRefs, state) {
      cardRefs.card.classList.toggle('is-over', state.isOver);
      cardRefs.badge.classList.toggle('caption-counter-badge-over', state.isOver);
      cardRefs.badge.classList.toggle('caption-counter-badge-near', !state.isOver && state.isNear);

      if (state.isOver) {
        cardRefs.value.textContent = formatNum(state.overBy);
        cardRefs.valueLabel.textContent = 'characters over limit';
      } else {
        cardRefs.value.textContent = formatNum(state.remaining);
        cardRefs.valueLabel.textContent = 'characters remaining';
      }

      cardRefs.usage.textContent = `${formatNum(state.used)} / ${formatNum(state.limit)} characters used`;
      cardRefs.fill.style.width = `${state.percent}%`;
      cardRefs.fill.classList.toggle('caption-counter-fill-warn', !state.isOver && state.isNear);
      cardRefs.fill.classList.toggle('caption-counter-fill-over', state.isOver);
      cardRefs.track.setAttribute('aria-valuenow', String(Math.min(state.used, state.limit)));
      cardRefs.track.setAttribute(
        'aria-valuetext',
        state.isOver
          ? `${formatNum(state.used)} of ${formatNum(state.limit)} characters used, ${formatNum(state.overBy)} over limit`
          : `${formatNum(state.remaining)} characters remaining`
      );
    }

    function renderLimitStatus(stats) {
      if (stats.chars === 0) {
        setStatus('Type or paste text to see live counts. Check Instagram (2,200) and YouTube title (100) limits before posting.', 'info');
        return;
      }

      const overParts = [];
      if (stats.instagram.isOver) {
        overParts.push(`${formatNum(stats.instagram.overBy)} over Instagram's 2,200 caption limit`);
      }
      if (stats.youtubeTitle.isOver) {
        overParts.push(`${formatNum(stats.youtubeTitle.overBy)} over YouTube's 100 title limit`);
      }

      if (overParts.length) {
        setStatus(`Over limit: ${overParts.join(' and ')}. Shorten your text to fit.`, 'error');
        return;
      }

      const nearParts = [];
      if (stats.instagram.isNear) nearParts.push(`Instagram: ${formatNum(stats.instagram.remaining)} left`);
      if (stats.youtubeTitle.isNear) nearParts.push(`YouTube title: ${formatNum(stats.youtubeTitle.remaining)} left`);
      if (nearParts.length) {
        setStatus(`Almost at the limit — ${nearParts.join(' · ')}.`, 'warning');
        return;
      }

      setStatus(
        `Within limits — ${formatNum(stats.instagram.remaining)} left for Instagram caption, ${formatNum(stats.youtubeTitle.remaining)} left for YouTube title.`,
        'success'
      );
    }

    function updateAll({ statusMode = 'limits' } = {}) {
      if (destroyed) return;
      const stats = computeCaptionStats(textArea.value);
      lastStats = stats;

      statEls.chars.textContent = formatNum(stats.chars);
      statEls.words.textContent = formatNum(stats.words);
      statEls.lines.textContent = formatNum(stats.lines);
      statEls.hashtags.textContent = formatNum(stats.hashtags);

      renderLimitCard(igCard, stats.instagram);
      renderLimitCard(ytCard, stats.youtubeTitle);

      if (stats.hashtags === 0) {
        tagSummaryText.textContent = 'No hashtags yet';
      } else {
        tagSummaryText.textContent = `${formatNum(stats.hashtags)} total · ${formatNum(stats.uniqueHashtags)} unique`;
      }

      dupBox.hidden = stats.duplicates.length === 0;
      if (stats.duplicates.length > 0) {
        dupTitle.textContent = `Duplicate hashtags found (${formatNum(stats.duplicateGroups)})`;
        dupText.textContent =
          `${stats.duplicateExtraCount === 1 ? '1 hashtag is repeated once' : `${formatNum(stats.duplicateExtraCount)} repeated uses in total`} — remove duplicates before posting.`;
        dupChips.replaceChildren();
        const shown = stats.duplicates.slice(0, MAX_DUPLICATE_CHIPS);
        for (const dup of shown) {
          const chip = document.createElement('span');
          chip.className = 'badge caption-counter-dup-chip';
          chip.textContent = `${dup.tag} ×${formatNum(dup.count)}`;
          dupChips.appendChild(chip);
        }
        const hiddenCount = stats.duplicates.length - shown.length;
        if (hiddenCount > 0) {
          const more = document.createElement('span');
          more.className = 'muted caption-counter-dup-more';
          more.textContent = `+ ${formatNum(hiddenCount)} more`;
          dupChips.appendChild(more);
        }
      } else {
        dupTitle.textContent = '';
        dupText.textContent = '';
        dupChips.replaceChildren();
      }

      clearBtn.disabled = textArea.value.length === 0;

      if (statusMode === 'limits') {
        renderLimitStatus(stats);
      }
    }

    function handleInput() {
      updateAll({ statusMode: 'limits' });
    }

    async function handleCopy() {
      if (destroyed) return;
      const text = textArea.value;
      if (!text) {
        setStatus('Nothing to copy yet — type or paste a caption or title first.', 'info');
      }
      const ok = await copyToClipboard(text, {
        successMessage: 'Text copied to clipboard.',
        emptyMessage: 'Type or paste text before copying.',
        errorMessage: 'Could not copy automatically. Select the text and copy it manually.'
      });
      if (destroyed || !ok) return;
      const stats = lastStats;
      if (stats.instagram.isOver || stats.youtubeTitle.isOver) {
        setStatus('Copied to clipboard — note your text is still over a character limit.', 'warning');
      } else {
        setStatus('Copied text to clipboard.', 'success');
      }
    }

    function handleClear() {
      if (textArea.value === '') return;
      textArea.value = '';
      updateAll({ statusMode: 'limits' });
      setStatus('Cleared.', 'info');
      textArea.focus();
    }

    textArea.addEventListener('input', handleInput);
    copyBtn.addEventListener('click', handleCopy);
    clearBtn.addEventListener('click', handleClear);

    root.append(editorGroup, statsGrid, limitsGrid, hashtagPanel, status);
    container.replaceChildren(root);
    updateAll();

    return () => {
      destroyed = true;
      textArea.removeEventListener('input', handleInput);
      copyBtn.removeEventListener('click', handleCopy);
      clearBtn.removeEventListener('click', handleClear);
    };
  }
};
