"""Arama ve ad eşleştirmesi için harf katlama.

Python'un `lower()`/`casefold()`'u "İ"yi iki karaktere ("i" + birleşen nokta) çeviriyor: "istanbul"
araması "İstanbul"u bulmuyor, üstelik metin uzadığı için bulunan konum da kayıyor. "I"/"ı" çifti
ise hiç buluşmuyor ("ISPARTA" ile "ısparta"). Burada dört harf de "i"ye iner ve uzunluk korunur."""

_DOTS = str.maketrans({"İ": "i", "I": "i", "ı": "i"})


def fold(text: str | None) -> str:
    return (text or "").translate(_DOTS).lower()
