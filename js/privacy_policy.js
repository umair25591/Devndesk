/*
 * Legal pages (privacy, terms, user agreement, cancellation): table of contents + card deck.
 *
 * >= 992px  "deck": cards are stacked; click a card (or a TOC entry) to bring the next/target card forward.
 *            Long cards scroll inside themselves (css/legal.css).
 * <  992px  "list": cards are shown one after another; TOC entries scroll to the card.
 */
(function ($) {
    const DECK_QUERY = window.matchMedia('(min-width: 992px)');
    const $cards = $('.cards .card');
    if (!$cards.length) return;

    const isDeck = () => DECK_QUERY.matches;
    const norm = (s) => (s || '').toUpperCase().replace(/[^A-Z0-9]+/g, '');

    // put `card` in front, with its neighbours as the "next" / "out" cards behind it
    function showCard(card) {
        const $card = $(card);
        let $prev = $card.prev('.card');
        let $next = $card.next('.card');
        if (!$prev.length) $prev = $cards.last();
        if (!$next.length) $next = $cards.first();

        $cards.removeClass('card--current card--out card--next');
        if ($prev[0] !== $card[0]) $prev.addClass('card--out');
        if ($next[0] !== $card[0]) $next.addClass('card--next');
        $card.addClass('card--current');
        $card.scrollTop(0);
    }

    function current() {
        const $c = $cards.filter('.card--current');
        return $c.length ? $c : $cards.first();
    }

    function nextCard() {
        const $n = current().next('.card');
        showCard($n.length ? $n : $cards.first());
    }

    showCard(current());

    // deck only: a click on a card brings the next one forward,
    // unless the click was on a link or the visitor was selecting text
    $cards.on('click', function (e) {
        if (!isDeck()) return;
        if ($(e.target).closest('a, button').length) return;
        if (String(window.getSelection ? window.getSelection() : '').trim()) return;
        nextCard();
    });

    // TOC: match entries to cards by heading text (ids on some pages don't match data-target exactly)
    function findCard(target) {
        const byId = document.getElementById(target);
        if (byId && byId.classList.contains('card')) return byId;
        const key = norm(target);
        if (!key) return null;
        return $cards.toArray().find((c) => {
            const h = c.querySelector('h1, h2');
            return norm(c.id) === key || (h && norm(h.textContent) === key);
        }) || null;
    }

    $('.toc-list a').on('click', function (e) {
        e.preventDefault();
        e.stopPropagation(); // the global '#' anchor-scroll handler in main.js must not run
        const card = findCard(this.getAttribute('data-target'));
        if (!card) return;

        if (isDeck()) {
            showCard(card);
            const deck = document.querySelector('.cards');
            const offset = window.innerWidth <= 1200 ? 110 : 30;
            window.scrollTo({ top: deck.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' });
        } else {
            const offset = window.innerWidth <= 1200 ? 110 : 30; // clear the fixed 90px header bar
            window.scrollTo({ top: card.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' });
        }
    });

    // keep a sane state when crossing the breakpoint (e.g. rotating a tablet)
    const onChange = () => showCard(current());
    if (DECK_QUERY.addEventListener) DECK_QUERY.addEventListener('change', onChange);
    else if (DECK_QUERY.addListener) DECK_QUERY.addListener(onChange);

    // TOC collapse toggle
    $('#toggleBtn').on('click', function () {
        const list = document.getElementById('toc-list');
        if (list) list.classList.toggle('show');
    });
})(jQuery);
