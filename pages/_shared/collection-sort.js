(() => {
    // ISO dates may contain only a known year or month. Unknown dates stay last.
    document.querySelectorAll(".video-grid, .travel-grid").forEach((collection) => {
        const cards = [...collection.children].filter((card) =>
            card.matches(".video-card, .travel-card"),
        );
        cards.sort((first, second) => {
            const firstDate = first.dataset.endDate || "";
            const secondDate = second.dataset.endDate || "";
            return secondDate.localeCompare(firstDate);
        });
        cards.forEach((card) => collection.appendChild(card));
    });
})();
