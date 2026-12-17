/* قوالب محتويات الغرف — نقطة بداية مقترحة تُعدَّل حسب الواقع، وكل تعديل يُحفظ للغرفة نفسها.
   لتغيير القالب الافتراضي لكل الغرف من نوع معيّن: عدّل هنا أو استعمل زر «تطبيق على كل الغرف من نفس النوع». */
(function () {
  const it = (n, q) => ({ n, q, c: 'جيدة' });

  function bedroom(room) {
    const twin = /مزدوجة/.test(room.type);
    const extraSingles = /2\s*فردي/.test(room.bed) ? 2 : 0;
    const list = [];
    if (twin) list.push(it('سرير فردي', 2), it('مرتبة سرير فردي', 2));
    else list.push(it('سرير زوجي كبير', 1), it('مرتبة سرير زوجي', 1));
    if (extraSingles) list.push(it('سرير فردي', extraSingles), it('مرتبة سرير فردي', extraSingles));
    const pax = room.pax || 2;
    list.push(
      it('وسائد نوم', pax * 2),
      it('بطانية', pax),
      it('مفرش سرير', twin || extraSingles ? (twin ? 2 : 1 + extraSingles) : 1),
      it('كومودينو', 2),
      it('أباجورة', 2),
      it('دولاب ملابس', 1),
      it('علاقات ملابس', 6),
      it('تسريحة بمرآة', 1),
      it('كرسي', 1),
      it('شاشة تلفزيون', 1),
      it('ريموت تلفزيون', 1),
      it('مكيف', 1),
      it('ريموت مكيف', 1),
      it('ثلاجة صغيرة', 1),
      it('غلاية كهربائية', 1),
      it('هاتف أرضي', 1),
      it('ستائر', 1),
      it('سجادة', 1),
      it('سلة قمامة', 2),
      it('مرآة حمام', 1),
      it('مجفف شعر', 1),
      it('ستارة حمام', 1),
      it('سجادة حمام', 1),
      it('منشفة كبيرة', pax),
      it('منشفة صغيرة', pax),
      it('سجادة صلاة', 1)
    );
    return list;
  }

  const kitchen = () => [
    it('موقد كهربائي', 1), it('مايكرويف', 1), it('طاولة طعام', 1), it('كراسي طعام', 2),
    it('طقم صحون', 1), it('أكواب', 4), it('طقم ملاعق وشوك', 1), it('طنجرة', 1), it('مقلاة', 1)
  ];
  const lounge = () => [it('كنبة', 1), it('طاولة وسط', 1)];
  const suite = () => [
    it('كنبة ثلاثية', 1), it('كراسي صالون', 2), it('طاولة وسط', 1), it('شاشة تلفزيون (الصالة)', 1),
    it('مكيف (الصالة)', 1), it('ثلاجة كبيرة', 1), it('موقد كهربائي', 1), it('مايكرويف', 1),
    it('طاولة طعام', 1), it('كراسي طعام', 4), it('طقم صحون', 1), it('أكواب', 6), it('طقم ملاعق وشوك', 1)
  ];

  /* يجمع البنود المتكررة بالاسم */
  function merge(list) {
    const map = new Map();
    for (const x of list) {
      if (map.has(x.n)) map.get(x.n).q += x.q; else map.set(x.n, { ...x });
    }
    return [...map.values()];
  }

  window.roomTemplate = function (room) {
    const t = room.type;
    let list = bedroom(room);
    if (/مطبخ/.test(t)) list = list.concat(kitchen());
    if (/vip/i.test(t)) list = list.concat(lounge());
    if (/جاكوزي/.test(t)) list = list.concat([it('حوض جاكوزي', 1)], lounge());
    if (/شقة/.test(t)) list = list.concat(suite());
    return merge(list);
  };
})();
