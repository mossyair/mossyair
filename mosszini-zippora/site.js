(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ---- i18n (mirror of worker STRINGS) ---- */
  var LANGS = ['en', 'es', 'ca'];
  var STRINGS = {
    en: {
      navIndex: 'Index', navWork: 'Work', navAbout: 'About', navContact: 'Contact',
      backWork: '← Work', notFound: 'Page not found',
      projNotFound: 'That project doesn’t exist.', seeAllWork: 'See all work →',
      bioSoon: 'Biography coming soon.', noProjects: 'No projects yet.', noImages: 'No images yet.',
      credits: 'Credits', talkToNaama: 'Talk with Naama →', talkToZippora: 'Talk with Zippora on WhatsApp →'
    },
    es: {
      navIndex: 'Inicio', navWork: 'Obra', navAbout: 'Estudio', navContact: 'Contacto',
      backWork: '← Obra', notFound: 'Página no encontrada',
      projNotFound: 'Este proyecto no existe.', seeAllWork: 'Ver toda la obra →',
      bioSoon: 'Biografía próximamente.', noProjects: 'Aún no hay proyectos.',
      noImages: 'Aún no hay imágenes.', credits: 'Créditos', talkToNaama: 'Habla con Naama →', talkToZippora: 'Habla con Séfora por WhatsApp →'
    },
    ca: {
      navIndex: 'Inici', navWork: 'Obra', navAbout: 'Estudi', navContact: 'Contacte',
      backWork: '← Obra', notFound: 'Pàgina no trobada',
      projNotFound: 'Aquest projecte no existeix.', seeAllWork: 'Veure tota l’obra →',
      bioSoon: 'Biografia pròximament.', noProjects: 'Encara no hi ha projectes.',
      noImages: 'Encara no hi ha imatges.', credits: 'Crèdits', talkToNaama: 'Parla amb la Naama →', talkToZippora: 'Parla amb la Sèfora per WhatsApp →'
    }
  };

  function currentLang() {
    var m = location.pathname.match(/^\/(es|ca)(?=\/|$)/);
    return m ? m[1] : 'en';
  }
  function langPrefix(L) {
    return L === 'en' ? '' : '/' + L;
  }
  function s(key, L) {
    return (STRINGS[L] || STRINGS.en)[key] || STRINGS.en[key] || '';
  }
  function t(field, L) {
    if (field && typeof field === 'object') {
      return field[L] || field.en || field.es || field.ca || '';
    }
    return field == null ? '' : String(field);
  }

  // Description text supports blank-line paragraphs, "## " headings, and a
  // standalone "{{image:/uploads/xyz.jpg}}" block referencing one of the
  // project's own images (inserted by the admin's "Insert" button) to place
  // a photo between passages of text.
  function paragraphs(text, images, altFallback, eagerFirst) {
    var usedEager = false;
    return String(text || '')
      .split(/\n{2,}/)
      .map(function (b) { return b.trim(); })
      .filter(Boolean)
      .map(function (b) {
        var h = b.match(/^##\s+(.*)$/);
        if (h) return '<h3>' + esc(h[1]) + '</h3>';
        var im = b.match(/^\{\{image:(.+?)\}\}$/);
        if (im) {
          var found = findImageBySrc(images, im[1].trim());
          if (!found) return '';
          var eager = !!eagerFirst && !usedEager;
          usedEager = true;
          return imgTag(found, altFallback, eager);
        }
        return '<p>' + esc(b).replace(/\n/g, '<br>') + '</p>';
      })
      .join('');
  }

  function findImageBySrc(images, src) {
    var list = images || [];
    for (var i = 0; i < list.length; i++) {
      if (imgSrc(list[i]) === src) return list[i];
    }
    return null;
  }

  function usedImageSrcs(text) {
    var map = {};
    String(text || '').replace(/\{\{image:(.+?)\}\}/g, function (all, src) {
      map[src.trim()] = true;
      return all;
    });
    return map;
  }

  function slugify(s) {
    return String(s || '')
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function projectSlug(p) {
    return slugify(p.title) || String(p.id || '').toLowerCase();
  }

  // Highest 4-digit year mentioned in p.year; projects with no year sort last.
  function projectYear(p) {
    var found = String(p.year || '').match(/\d{4}/g);
    return found ? Math.max.apply(null, found.map(Number)) : -1;
  }

  function projectsByYear(list) {
    return (list || []).slice().sort(function (a, b) {
      return projectYear(b) - projectYear(a);
    });
  }

  function imgObj(x) {
    if (typeof x === 'string') return { src: x, w: 0, h: 0, alt: '' };
    if (x && typeof x === 'object' && typeof x.src === 'string') {
      return { src: x.src, w: +x.w || 0, h: +x.h || 0, alt: typeof x.alt === 'string' ? x.alt : '' };
    }
    return { src: '', w: 0, h: 0, alt: '' };
  }

  function imgSrc(x) {
    return imgObj(x).src;
  }

  function imgTag(x, altFallback, eager) {
    var o = imgObj(x);
    if (!o.src) return '';
    var dim = o.w && o.h ? ' width="' + o.w + '" height="' + o.h + '"' : '';
    var load = eager ? '' : ' loading="lazy" decoding="async"';
    return '<img src="' + esc(o.src) + '"' + dim + ' alt="' + esc(o.alt || altFallback || '') + '"' + load + '>';
  }

  // `excludeSrcs` (a map from usedImageSrcs) drops images already placed
  // inline in the description; `suppressEager` stops the gallery from
  // claiming the eager/LCP slot when an inline image already got it.
  function projectMedia(p, excludeSrcs, suppressEager) {
    var html = (p.videos || [])
      .map(function (v) {
        var src = videoEmbedSrc(v);
        return src
          ? '<div class="embed"><iframe src="' + esc(src) +
              '" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></div>'
          : '';
      })
      .join('');
    var noVideo = !html;
    var imgs = (p.images || []).filter(function (x) {
      return !(excludeSrcs && excludeSrcs[imgSrc(x)]);
    });
    html += imgs
      .map(function (x, i) {
        return imgTag(x, p.title, !suppressEager && noVideo && i === 0);
      })
      .join('');
    return html;
  }

  function videoEmbedSrc(url) {
    var u = String(url || '').trim();
    var yt = u.match(
      /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/
    );
    if (yt) return 'https://www.youtube.com/embed/' + yt[1];
    var vm = u.match(/vimeo\.com\/(?:video\/)?(\d+)(?:[/?]([A-Za-z0-9]+))?/);
    if (vm) return 'https://player.vimeo.com/video/' + vm[1] + (vm[2] ? '?h=' + vm[2] : '');
    return null;
  }

  function instagramIcon() {
    return (
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c2.7 0 3.05.01 4.12.06 1.06.05 1.79.22 2.42.46.66.26 1.22.6 1.77 1.16.56.55.9 1.11 1.16 1.77.24.63.41 1.36.46 2.42.05 1.07.06 1.42.06 4.12s-.01 3.05-.06 4.12c-.05 1.06-.22 1.79-.46 2.42a4.9 4.9 0 0 1-1.16 1.77c-.55.56-1.11.9-1.77 1.16-.63.24-1.36.41-2.42.46-1.07.05-1.42.06-4.12.06s-3.05-.01-4.12-.06c-1.06-.05-1.79-.22-2.42-.46a4.9 4.9 0 0 1-1.77-1.16 4.9 4.9 0 0 1-1.16-1.77c-.24-.63-.41-1.36-.46-2.42C2.01 15.05 2 14.7 2 12s.01-3.05.06-4.12c.05-1.06.22-1.79.46-2.42a4.9 4.9 0 0 1 1.16-1.77A4.9 4.9 0 0 1 5.45 2.52c.63-.24 1.36-.41 2.42-.46C8.95 2.01 9.3 2 12 2zm0 1.8c-2.65 0-2.97.01-4.02.06-.97.04-1.5.2-1.85.34-.46.18-.8.4-1.15.74-.35.35-.56.68-.74 1.15-.14.35-.3.88-.34 1.85-.05 1.05-.06 1.37-.06 4.02s.01 2.97.06 4.02c.04.97.2 1.5.34 1.85.18.46.4.8.74 1.15.35.35.68.56 1.15.74.35.14.88.3 1.85.34 1.05.05 1.37.06 4.02.06s2.97-.01 4.02-.06c.97-.04 1.5-.2 1.85-.34.46-.18.8-.4 1.15-.74.35-.35.56-.68.74-1.15.14-.35.3-.88.34-1.85.05-1.05.06-1.37.06-4.02s-.01-2.97-.06-4.02c-.04-.97-.2-1.5-.34-1.85a3.1 3.1 0 0 0-.74-1.15 3.1 3.1 0 0 0-1.15-.74c-.35-.14-.88-.3-1.85-.34-1.05-.05-1.37-.06-4.02-.06zm0 3.06a5.14 5.14 0 1 1 0 10.28 5.14 5.14 0 0 1 0-10.28zm0 8.48a3.34 3.34 0 1 0 0-6.68 3.34 3.34 0 0 0 0 6.68zm6.54-8.69a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0z"/></svg>'
    );
  }

  async function getContent() {
    var r = await fetch('/api/content', { cache: 'no-store' });
    if (!r.ok) throw new Error('content unavailable');
    return r.json();
  }

  function hydrateChrome(c, active) {
    var name = c.studioName || 'MossZini Studio';
    var L = currentLang();

    var social = document.getElementById('social');
    if (social) {
      social.innerHTML = c.studioInstagram
        ? '<a href="' + esc(c.studioInstagram) + '" target="_blank" rel="noopener" title="' +
          esc(name) + ' on Instagram">' + instagramIcon() + '</a>'
        : '';
    }

    document.querySelectorAll('[data-wordmark]').forEach(function (el) {
      el.textContent = name.toUpperCase();
    });

    var tagline = document.getElementById('tagline');
    if (tagline) {
      var tl = t(c.tagline, L);
      tagline.textContent = tl;
      tagline.hidden = !tl;
    }

    document.querySelectorAll('[data-copyright]').forEach(function (el) {
      el.textContent = '© 2005 ' + name;
    });

    var navKey = active === 'project' ? 'work' : active;
    document.querySelectorAll('nav.main a').forEach(function (a) {
      if (a.dataset.key === navKey) {
        var here = document.createElement('span');
        here.className = 'here';
        here.innerHTML = '[<span class="ghost">' + esc(a.textContent) + '</span>]';
        a.replaceWith(here);
      }
    });

    var names = (c.members || []).map(function (m) { return m.name; }).filter(Boolean).join(' & ');
    if (active !== 'project' && active !== 'notfound') {
      document.title =
        active === 'index'
          ? (names ? name + ' — ' + names : name)
          : active === 'about'
            ? (names ? s('navAbout', L) + ' — ' + name + ' (' + names + ')' : s('navAbout', L) + ' — ' + name)
            : active === 'work'
              ? s('navWork', L) + ' — ' + name
              : active === 'contact'
                ? s('navContact', L) + ' — ' + name
                : name;
    }
  }

  var renderers = {
    index: function (c) {
      var main = document.getElementById('main');
      var entries = (c.homeImages || []).map(imgObj).filter(function (o) { return o.src; });
      var imgs = entries.map(function (o) { return o.src; });
      var studio = c.studioName || 'MossZini Studio';
      var alt0 = esc((entries[0] && entries[0].alt) || studio);

      if (!imgs.length) {
        if (!main.querySelector('.hero')) {
          main.innerHTML =
            '<div class="hero empty"><p class="note">' + esc(s('noImages', currentLang())) + '</p></div>';
        }
        return;
      }

      if (imgs.length === 1) {
        if (!main.querySelector('.hero img')) {
          main.innerHTML = '<div class="hero"><img src="' + esc(imgs[0]) + '" alt="' + alt0 + '"></div>';
        }
        return;
      }

      // Reuse the server-rendered slideshow if it's there (no layout shift).
      // The server picks a random starting image and records it in data-start;
      // if we build the slideshow ourselves, pick one here.
      var host = main.querySelector('.hero.slideshow');
      var start;
      if (!host) {
        start = Math.floor(Math.random() * imgs.length);
        main.innerHTML =
          '<div class="hero slideshow">' +
          '<img class="slide current" src="' + esc(imgs[start]) + '" alt="' + alt0 + '">' +
          '<img class="slide" src="" alt="' + esc(studio) + '">' +
          '</div>';
        host = main.querySelector('.hero.slideshow');
      } else {
        start = parseInt(host.getAttribute('data-start'), 10);
        if (isNaN(start) || start < 0 || start >= imgs.length) start = 0;
      }

      var slides = host.querySelectorAll('.slide');
      var idx = start;
      var front = 0;
      setInterval(function () {
        idx = (idx + 1) % imgs.length;
        var incoming = slides[front === 0 ? 1 : 0];
        var outgoing = slides[front];
        var reveal = function () {
          incoming.classList.add('current');
          outgoing.classList.remove('current');
          front = front === 0 ? 1 : 0;
        };
        incoming.onload = reveal;
        incoming.src = imgs[idx];
        if (incoming.complete && incoming.src) reveal();
      }, 3000);
    },

    notfound: function () {
      /* body is static in 404.html — nothing to render */
    },

    work: function (c) {
      var main = document.getElementById('main');
      var L = currentLang();
      var px = langPrefix(L);
      var ps = projectsByYear(c.projects);
      var body = ps.length
        ? ps
            .map(function (p, i) {
              var cover = (p.images || [])[0];
              var medium = t(p.medium, L);
              return (
                '<a class="project-row" href="' + px + '/work/' + esc(projectSlug(p)) + '">' +
                '<div class="meta">' +
                '<div class="title">' + (esc(p.title) || 'Untitled') + '</div>' +
                (medium ? '<p>' + esc(medium) + '</p>' : '') +
                (p.year ? '<p>' + esc(p.year) + '</p>' : '') +
                '</div>' +
                '<div class="cover">' +
                (cover ? imgTag(cover, p.title, i < 2) : '<div class="ph"></div>') +
                '</div>' +
                '</a>'
              );
            })
            .join('')
        : '<p class="note">' + esc(s('noProjects', L)) + '</p>';
      main.innerHTML = '<h1 class="section-label">' + esc(s('navWork', L)) + '</h1>' + body;
    },

    project: function (c) {
      var main = document.getElementById('main');
      var L = currentLang();
      var px = langPrefix(L);
      var ps = c.projects || [];
      var parts = location.pathname.replace(/^\/(es|ca)(?=\/)/, '').split('/');
      var slug = decodeURIComponent(parts[2] || '').toLowerCase();
      var p = ps.filter(function (x) { return projectSlug(x) === slug; })[0];

      if (!p) {
        main.innerHTML =
          '<p class="crumb"><a href="' + px + '/work">' + esc(s('backWork', L)) + '</a></p>' +
          '<h1 class="section-label">' + esc(s('notFound', L)) + '</h1>' +
          '<p class="note">' + esc(s('projNotFound', L)) + ' <a href="' + px + '/work">' +
          esc(s('seeAllWork', L)) + '</a></p>';
        return;
      }

      document.title = (p.title || 'Untitled') + ' — ' + (c.studioName || 'MossZini Studio');

      var desc = t(p.description, L);
      var medium = t(p.medium, L);
      var hasVideo = (p.videos || []).some(function (v) { return !!videoEmbedSrc(v); });
      var used = usedImageSrcs(desc);
      var hasInline = Object.keys(used).length > 0;
      var media = projectMedia(p, used, hasInline);
      var proseHtml = desc ? paragraphs(desc, p.images, p.title, !hasVideo) : '';
      var creditsHtml = (p.credits || '').trim()
        ? '<section class="credits"><h2 class="credits-label">' + esc(s('credits', L)) +
          '</h2><div class="credits-body">' + esc(p.credits.trim()).replace(/\r?\n/g, '<br>') + '</div></section>'
        : '';
      var naamaLink = projectSlug(p) === 'naama'
        ? '<p class="detail-cta"><a href="/naama">' + esc(s('talkToNaama', L)) + '</a></p>'
        : '';
      var zipporaLink = projectSlug(p) === 'zippora'
        ? '<p class="detail-cta"><a href="https://wa.me/34633271107?text=Hola%2C%20S%C3%A9fora." target="_blank" rel="noopener">' + esc(s('talkToZippora', L)) + '</a></p>'
        : '';
      main.innerHTML =
        '<p class="crumb"><a href="' + px + '/work">' + esc(s('backWork', L)) + '</a></p>' +
        '<article class="project-detail">' +
        '<h1 class="title">' + (esc(p.title) || 'Untitled') + '</h1>' +
        '<div class="detail-meta">' +
        (medium ? '<span>' + esc(medium) + '</span>' : '') +
        (p.year ? '<span>' + esc(p.year) + '</span>' : '') +
        '</div>' +
        naamaLink + zipporaLink +
        (proseHtml ? '<div class="prose">' + proseHtml + '</div>' : '') +
        (media ? '<div class="detail-media">' + media + '</div>' : '') +
        creditsHtml +
        '</article>';
    },

    about: function (c) {
      var main = document.getElementById('main');
      var L = currentLang();
      var studio = c.studioName || 'MossZini Studio';
      var imgs = c.aboutImages || [];
      var aboutText = t(c.about, L);
      var used = usedImageSrcs(aboutText);
      var body = aboutText
        ? paragraphs(aboutText, imgs, studio, true)
        : '<p class="note">' + esc(s('bioSoon', L)) + '</p>';
      var extra = imgs
        .filter(function (x) { return !used[imgSrc(x)]; })
        .map(function (x, i) { return imgTag(x, studio, !aboutText && i === 0); })
        .join('');
      var igs = (c.members || [])
        .filter(function (m) { return m.instagram; })
        .map(function (m) {
          return '<a href="' + esc(m.instagram) + '" target="_blank" rel="noopener">' + esc(m.name) + '</a>';
        })
        .join('');
      var social = igs ? '<p class="about-ig">' + igs + '</p>' : '';
      main.innerHTML =
        '<h1 class="section-label">' + esc(s('navAbout', L)) + '</h1><div class="prose">' + body + extra + social + '</div>';
    },

    contact: function (c) {
      var main = document.getElementById('main');
      var blocks = (c.members || [])
        .map(function (m) {
          return (
            '<div class="contact-block">' +
            '<div class="who">' + esc(m.name) + '</div>' +
            (m.email ? '<div><a href="mailto:' + esc(m.email) + '">' + esc(m.email) + '</a></div>' : '') +
            (m.instagram
              ? '<div><a href="' + esc(m.instagram) + '" target="_blank" rel="noopener">Instagram</a></div>'
              : '') +
            '</div>'
          );
        })
        .join('');
      main.innerHTML =
        '<h1 class="section-label">' + esc(s('navContact', currentLang())) + '</h1>' + blocks;
    }
  };

  window.site = {
    page: async function (key) {
      var c;
      try {
        c = await getContent();
      } catch (e) {
        c = { studioName: 'MossZini Studio', members: [], projects: [] };
      }
      hydrateChrome(c, key);
      (renderers[key] || function () {})(c);
    }
  };
})();
