import { Manhwa } from "../models/manhwa.js";

export function slugifyManhwaTitle(title) {
    const slug = String(title ?? "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .normalize("NFC")
        .toLowerCase()
        .trim()
        .replace(/[^\p{L}\p{N}]+/gu, "-")
        .replace(/^-+|-+$/g, "");
    return slug || "manhwa";
}

export async function uniqueManhwaSlug(title, excludedId) {
    const base = slugifyManhwaTitle(title);
    let slug = base;
    let suffix = 2;
    while (await Manhwa.exists({
        slug,
        ...(excludedId ? { _id: { $ne: excludedId } } : {}),
    })) {
        slug = `${base}-${suffix}`;
        suffix += 1;
    }
    return slug;
}

// Titles created before friendly URLs did not have a slug. Populate them when
// the public catalogue is first requested so existing libraries keep working.
export async function backfillManhwaSlugs() {
    const missingSlugs = await Manhwa.find({ $or: [{ slug: { $exists: false } }, { slug: "" }] }).sort({ createdAt: 1 });
    for (const manhwa of missingSlugs) {
        manhwa.slug = await uniqueManhwaSlug(manhwa.title, manhwa._id);
        await manhwa.save();
    }
}
