/*!
 * Chardho Aspire Institute — API client for the static site.
 *
 * Loaded after the page's main script. It upgrades the demo handlers to real
 * requests against the Node/Express backend and, whenever the API is not
 * reachable (e.g. the HTML opened from disk or a static-only host), falls back
 * to the original browser-only behaviour so the site keeps working.
 */
(function () {
  'use strict';

  var API_BASE = window.CHARDHO_API_BASE || '';
  var TOKEN_KEY = 'chardho_token';
  var USER_KEY = 'chardho_user';
  var availability = null;
  var currentUser = null;

  function readToken() {
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch (err) {
      return null;
    }
  }

  function setToken(token) {
    try {
      if (token) sessionStorage.setItem(TOKEN_KEY, token);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch (err) {
      /* private mode: keep in memory only */
    }
  }

  function readStoredUser() {
    try {
      return JSON.parse(sessionStorage.getItem(USER_KEY) || 'null');
    } catch (err) {
      return null;
    }
  }

  function storeUser(user) {
    currentUser = user || null;
    try {
      if (user) sessionStorage.setItem(USER_KEY, JSON.stringify(user));
      else sessionStorage.removeItem(USER_KEY);
    } catch (err) {
      /* ignore */
    }
  }

  function toast(message, type) {
    if (typeof window.showToast === 'function') {
      window.showToast(message, type || 'info');
    }
  }

  function element(id) {
    return document.getElementById(id);
  }

  function valueOf(id) {
    var el = element(id);
    return el ? String(el.value || '').trim() : '';
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function rupees(amount) {
    return '\u20B9' + Number(amount || 0).toLocaleString('en-IN') + '/-';
  }

  function apiError(message, status) {
    var error = new Error(message);
    error.status = status;
    return error;
  }

  function request(path, options) {
    var opts = options || {};
    var token = readToken();
    var controller = new AbortController();
    var timer = setTimeout(function () {
      controller.abort();
    }, opts.timeout || 10000);
    var headers = { accept: 'application/json' };
    if (opts.body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = 'Bearer ' + token;

    return fetch(API_BASE + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: controller.signal,
      credentials: 'same-origin',
    })
      .then(function (response) {
        return response
          .json()
          .catch(function () {
            return null;
          })
          .then(function (payload) {
            if (!response.ok) {
              var info = (payload && payload.error) || {};
              var error = apiError(info.message || 'Request failed (' + response.status + ')', response.status);
              error.code = info.code;
              error.details = info.details;
              if (response.status === 401 && opts.auth !== false) {
                setToken(null);
                storeUser(null);
              }
              throw error;
            }
            return payload || {};
          });
      })
      .finally(function () {
        clearTimeout(timer);
      });
  }

  function checkAvailability(force) {
    if (availability && !force) return availability;
    var timeoutSignal;
    try {
      timeoutSignal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout
        ? AbortSignal.timeout(2500)
        : undefined;
    } catch (err) {
      timeoutSignal = undefined;
    }
    availability = fetch(API_BASE + '/api/health', {
      headers: { accept: 'application/json' },
      signal: timeoutSignal,
    })
      .then(function (response) {
        if (!response.ok) return false;
        var type = response.headers.get('content-type') || '';
        if (type.indexOf('application/json') === -1) return false;
        return response
          .json()
          .then(function (payload) {
            return Boolean(payload && payload.data && payload.data.status === 'ok');
          })
          .catch(function () {
            return false;
          });
      })
      .catch(function () {
        return false;
      });
    return availability;
  }

  function ensureApi() {
    return checkAvailability().then(function (ok) {
      return ok;
    });
  }

  function withFallback(original, action) {
    return function (event) {
      var handler = action.bind(this, event);
      ensureApi()
        .then(function (available) {
          if (!available) {
            if (typeof original === 'function') original.call(this, event);
            return null;
          }
          return handler();
        })
        .catch(function (error) {
          toast(error && error.message ? error.message : 'Could not reach the campus server.', 'info');
        });
    };
  }

  function findCourse(courseId) {
    try {
      if (typeof courses !== 'undefined') {
        return courses.find(function (course) {
          return course.id === courseId;
        });
      }
    } catch (err) {
      /* not available */
    }
    return null;
  }

  // Mutate the main script's catalog arrays in place (they are `const`).
  function replaceArray(name, items) {
    try {
      if (name === 'courses' && typeof courses !== 'undefined') {
        courses.length = 0;
        Array.prototype.push.apply(courses, items);
        return true;
      }
      if (name === 'facultyMembers' && typeof facultyMembers !== 'undefined') {
        facultyMembers.length = 0;
        Array.prototype.push.apply(facultyMembers, items);
        return true;
      }
      if (name === 'announcements' && typeof announcements !== 'undefined') {
        announcements.length = 0;
        Array.prototype.push.apply(announcements, items);
        return true;
      }
    } catch (err) {
      /* script not loaded yet */
    }
    return false;
  }

  function activeCategory() {
    var button = document.querySelector('.cat-btn.bg-indigo-600');
    return button ? button.getAttribute('data-cat') : 'All';
  }

  function refreshCatalog() {
    return request('/api/courses').then(function (payload) {
      replaceArray('courses', payload.data || []);
      if (typeof window.renderCatalog === 'function') {
        window.renderCatalog(activeCategory() || 'All');
      }
    });
  }

  function refreshAnnouncements() {
    return request('/api/announcements').then(function (payload) {
      var items = (payload.data || []).map(function (item) {
        return { tag: item.tag, title: item.title, desc: item.body };
      });
      replaceArray('announcements', items);
      if (typeof window.renderHomeContent === 'function') window.renderHomeContent();
    });
  }

  // ------------------------------------------------------------- Dashboard bits
  function renderStudentEnrollment(data) {
    var card = element('student-enrolled-card');
    if (!card) return;
    var enrollment = data.enrollments && data.enrollments[0];
    if (!enrollment) {
      card.innerHTML =
        '<div class="text-xs text-slate-500">No active enrollment is linked to this account yet. ' +
        'Please contact the Hindupur front desk on ' +
        '<a class="font-bold underline" href="tel:+919492620142">+91 94926 20142</a>.</div>';
      return;
    }
    var course = findCourse(enrollment.courseId) || {};
    var title = course.title || enrollment.courseTitle;
    var image = course.image || 'logo.png';
    var mentor = course.instructor || 'Chardho Mentor';
    var statusTone = enrollment.status === 'verified'
      ? 'bg-emerald-500/15 text-emerald-600'
      : 'bg-amber-500/15 text-amber-600';
    card.innerHTML =
      '<div class="flex flex-col sm:flex-row items-center justify-between gap-4">' +
      '  <div class="flex items-center gap-4">' +
      '    <img src="' + escapeHtml(image) + '" alt="' + escapeHtml(title) + '" class="w-16 h-16 rounded-2xl object-cover">' +
      '    <div>' +
      '      <span class="text-[10px] font-extrabold uppercase text-indigo-600 dark:text-cyan-400">Enrolled Track: ' +
      escapeHtml(enrollment.track) + '</span>' +
      '      <h3 class="text-base font-black">' + escapeHtml(title) + '</h3>' +
      '      <p class="text-xs text-slate-500">Lead Mentor: ' + escapeHtml(mentor) + '</p>' +
      '      <p class="text-[10px] font-mono font-bold text-slate-400 mt-1">Ref ' +
      escapeHtml(enrollment.reference) + ' · ' + rupees(enrollment.amount) + '</p>' +
      '    </div>' +
      '  </div>' +
      '  <div class="flex flex-wrap items-center gap-2">' +
      '    <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ' + statusTone + '">' +
      escapeHtml(enrollment.status) + '</span>' +
      '    <button onclick="downloadStudyGuide(\'' + escapeHtml(enrollment.courseId) + '\')" class="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold cursor-pointer">Download Notes</button>' +
      '    <button onclick="openCertGenerator(\'' + escapeHtml(enrollment.courseId) + '\')" class="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-extrabold cursor-pointer">Get Certificate</button>' +
      '  </div>' +
      '</div>';
  }

  function hydrateStudentDashboard() {
    if (!readToken()) return Promise.resolve();
    return request('/api/student/dashboard')
      .then(function (payload) {
        renderStudentEnrollment(payload.data || {});
        if (payload.data && payload.data.user) {
          storeUser(payload.data.user);
          var nameEl = element('stu-welcome-name');
          if (nameEl) nameEl.textContent = 'Welcome back, ' + payload.data.user.name;
        }
      })
      .catch(function () {
        /* dashboard stays on the demo content */
      });
  }

  function refreshAdminData() {
    if (!readToken() || !currentUser || currentUser.role !== 'admin') return Promise.resolve();
    return Promise.all([
      request('/api/admin/summary'),
      request('/api/admin/enrollments?limit=10'),
    ]).then(function (results) {
      var summary = results[0].data || {};
      var rows = results[1].data || [];
      var kpis = element('admin-kpis');
      if (kpis) {
        kpis.innerHTML =
          '<div class="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">' +
          '<div class="text-xs font-bold text-slate-500">Active Programs</div>' +
          '<div class="text-2xl font-black text-indigo-600 dark:text-cyan-400 mt-1">' + (summary.courses || 0) + '</div></div>' +
          '<div class="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">' +
          '<div class="text-xs font-bold text-slate-500">Recorded Enrollments</div>' +
          '<div class="text-2xl font-black text-emerald-500 mt-1">' + (summary.enrollments || 0) + '</div></div>' +
          '<div class="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">' +
          '<div class="text-xs font-bold text-slate-500">Placement Track Ratio</div>' +
          '<div class="text-2xl font-black text-amber-500 mt-1">' + (summary.placementRatio || 0) + '%</div></div>' +
          '<div class="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">' +
          '<div class="text-xs font-bold text-slate-500">Verified Certificates</div>' +
          '<div class="text-2xl font-black text-slate-900 dark:text-white mt-1">' + (summary.activeCertificates || 0) + '</div></div>';
      }

      var tbody = element('admin-enrollments-tbody');
      if (tbody) {
        if (!rows.length) {
          tbody.innerHTML = '<tr><td colspan="5" class="py-4 text-xs text-slate-500">No enrollments recorded yet.</td></tr>';
        } else {
          tbody.innerHTML = rows
            .map(function (row) {
              var tone = row.status === 'verified'
                ? 'bg-emerald-500/15 text-emerald-600'
                : row.status === 'cancelled'
                  ? 'bg-rose-500/15 text-rose-600'
                  : 'bg-amber-500/15 text-amber-600';
              return (
                '<tr>' +
                '<td class="py-3 pr-4 font-extrabold">' + escapeHtml(row.studentName) + '</td>' +
                '<td class="py-3 pr-4">' + escapeHtml(row.courseTitle) + '</td>' +
                '<td class="py-3 pr-4"><span class="px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-cyan-400 font-bold">' +
                escapeHtml(row.track) + '</span></td>' +
                '<td class="py-3 pr-4 font-black">' + rupees(row.amount) + '</td>' +
                '<td class="py-3"><span class="px-2.5 py-0.5 rounded-full font-extrabold ' + tone + '">' +
                escapeHtml(row.status) + '</span></td>' +
                '</tr>'
              );
            })
            .join('');
        }
      }
    });
  }

  // ------------------------------------------------------------------ Handlers
  var originals = {
    submitEnrollment: window.submitEnrollment,
    handleContactSubmit: window.handleContactSubmit,
    verifyCredential: window.verifyCredential,
    handleStudentLogin: window.handleStudentLogin,
    handleFacultyLogin: window.handleFacultyLogin,
    handleAdminLogin: window.handleAdminLogin,
    logoutPortal: window.logoutPortal,
    publishFacultyNote: window.publishFacultyNote,
    handleAdminAddCourse: window.handleAdminAddCourse,
    handleAdminAnnouncement: window.handleAdminAnnouncement,
    renderAdminData: window.renderAdminData,
    downloadCertificateFile: window.downloadCertificateFile,
  };

  window.submitEnrollment = withFallback(originals.submitEnrollment, function (event) {
    var name = valueOf('enroll-name');
    var phone = valueOf('enroll-phone');
    var courseId = typeof activeCourseId !== 'undefined' ? activeCourseId : null;
    var track = typeof activeSelectedTrack !== 'undefined' ? activeSelectedTrack : 'With Placements';
    var paymentMethod = typeof activePaymentMethod !== 'undefined' ? activePaymentMethod : 'UPI / QR';
    if (!courseId || !name || !phone) {
      originals.submitEnrollment.call(window, event);
      return null;
    }
    return request('/api/enrollments', {
      method: 'POST',
      body: {
        courseId: courseId,
        track: track,
        studentName: name,
        phone: phone,
        paymentMethod: paymentMethod,
      },
    }).then(function (payload) {
      var row = payload.data;
      try {
        if (typeof enrollmentsLog !== 'undefined') {
          enrollmentsLog.unshift({
            student: row.studentName,
            course: row.courseTitle,
            track: row.track,
            amount: rupees(row.amount),
            status: 'Pending (' + row.paymentMethod + ')',
          });
        }
      } catch (err) {
        /* ignore */
      }
      if (typeof originals.renderAdminData === 'function') originals.renderAdminData();
      if (typeof window.closeEnrollModal === 'function') window.closeEnrollModal();
      if (event && event.target && event.target.reset) event.target.reset();
      toast(payload.message || 'Seat reserved! Our advisor will call you shortly.', 'success');
    });
  });

  window.handleContactSubmit = withFallback(originals.handleContactSubmit, function (event) {
    var payload = {
      name: valueOf('contact-name'),
      phone: valueOf('contact-phone'),
      course: valueOf('contact-course-select'),
      message: valueOf('contact-message'),
    };
    if (!payload.name || !payload.message) {
      originals.handleContactSubmit.call(window, event);
      return null;
    }
    return request('/api/contact', { method: 'POST', body: payload }).then(function (response) {
      if (event && event.target && event.target.reset) event.target.reset();
      toast(response.message || 'Counseling request received!', 'success');
    });
  });

  window.verifyCredential = withFallback(originals.verifyCredential, function (event) {
    if (event) event.preventDefault();
    var input = element('verify-input');
    var box = element('verify-result');
    if (!input || !box) return null;
    var credentialId = String(input.value || '').trim().toUpperCase();
    if (!credentialId) return null;
    box.classList.remove('hidden');

    return request('/api/certificates/' + encodeURIComponent(credentialId))
      .then(function (payload) {
        var data = payload.data || {};
        if (data.verified) {
          try {
            if (typeof verifiedCertificates !== 'undefined') {
              verifiedCertificates[credentialId] = {
                student: data.student,
                course: data.course,
                date: data.issuedOn,
                grade: data.grade,
              };
            }
          } catch (err) {
            /* ignore */
          }
          box.innerHTML =
            '<div class="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2 text-xs">' +
            '<div class="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-black text-sm">' +
            '<i class="fa-solid fa-circle-check text-base"></i>' +
            '<span>Verified Authentic Credential · ' + escapeHtml(credentialId) + '</span></div>' +
            '<div class="grid sm:grid-cols-2 gap-2 pt-2 text-slate-700 dark:text-slate-200">' +
            '<div><span class="text-slate-400">Graduate:</span> <strong>' + escapeHtml(data.student) + '</strong></div>' +
            '<div><span class="text-slate-400">Program:</span> <strong>' + escapeHtml(data.course) + '</strong></div>' +
            '<div><span class="text-slate-400">Issued On:</span> <strong>' + escapeHtml(data.issuedOn) + '</strong></div>' +
            '<div><span class="text-slate-400">Standing:</span> <strong>' + escapeHtml(data.grade) + '</strong></div>' +
            '</div></div>';
          return;
        }
        if (data.status === 'revoked') {
          box.innerHTML =
            '<div class="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-2">' +
            '<i class="fa-solid fa-triangle-exclamation"></i>' +
            '<span>Credential <strong>' + escapeHtml(credentialId) + '</strong> has been revoked by the institute.</span></div>';
          return;
        }
        box.innerHTML =
          '<div class="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-2">' +
          '<i class="fa-solid fa-triangle-exclamation"></i>' +
          '<span>No active certificate found for "' + escapeHtml(credentialId) + '".</span></div>';
      })
      .catch(function (error) {
        box.innerHTML =
          '<div class="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold">' +
          escapeHtml(error.message) + '</div>';
      });
  });

  window.handleStudentLogin = withFallback(originals.handleStudentLogin, function (event) {
    event.preventDefault();
    var otpGroup = element('stu-otp-group');
    var usingOtp = otpGroup ? !otpGroup.classList.contains('hidden') : false;
    var identifier = valueOf('stu-email');
    var password = valueOf('stu-pass');
    var code = valueOf('stu-otp');
    if (!identifier) {
      originals.handleStudentLogin.call(window, event);
      return null;
    }
    var pending = usingOtp
      ? request('/api/auth/otp/verify', { method: 'POST', body: { identifier: identifier, code: code } })
      : request('/api/auth/login', {
        method: 'POST',
        body: { role: 'student', identifier: identifier, password: password },
      });

    return pending.then(function (payload) {
      setToken(payload.data.token);
      storeUser(payload.data.user);
      element('student-login-box').classList.add('hidden');
      element('student-dashboard-box').classList.remove('hidden');
      var nameEl = element('stu-welcome-name');
      if (nameEl) nameEl.textContent = 'Welcome back, ' + payload.data.user.name;
      toast(payload.message || 'Signed in to the Student Learning Portal', 'success');
      return hydrateStudentDashboard();
    });
  });

  window.handleFacultyLogin = withFallback(originals.handleFacultyLogin, function (event) {
    event.preventDefault();
    return request('/api/auth/login', {
      method: 'POST',
      body: {
        role: 'faculty',
        identifier: valueOf('fac-email'),
        password: valueOf('fac-pass'),
      },
    }).then(function (payload) {
      setToken(payload.data.token);
      storeUser(payload.data.user);
      var dept = valueOf('fac-dept');
      var badge = element('fac-dept-badge');
      if (badge) badge.textContent = dept || payload.data.user.department || 'Faculty';
      element('faculty-login-box').classList.add('hidden');
      element('faculty-dashboard-box').classList.remove('hidden');
      toast(payload.message || 'Signed in to the Faculty Academic Portal', 'success');
    });
  });

  window.handleAdminLogin = withFallback(originals.handleAdminLogin, function (event) {
    event.preventDefault();
    return request('/api/auth/login', {
      method: 'POST',
      body: {
        role: 'admin',
        identifier: valueOf('adm-email'),
        password: valueOf('adm-pass'),
        pin: valueOf('adm-pin'),
      },
    }).then(function (payload) {
      setToken(payload.data.token);
      storeUser(payload.data.user);
      element('admin-login-box').classList.add('hidden');
      element('admin-dashboard-box').classList.remove('hidden');
      toast(payload.message || 'Unlocked the Admin Command Center', 'success');
      return refreshAdminData();
    });
  });

  window.logoutPortal = function (portalType) {
    var finish = function () {
      setToken(null);
      storeUser(null);
      if (typeof originals.logoutPortal === 'function') originals.logoutPortal(portalType);
    };
    if (!readToken()) {
      finish();
      return;
    }
    request('/api/auth/logout', { method: 'POST' })
      .catch(function () {
        /* revoking is best-effort; local sign-out still happens */
      })
      .finally(finish);
  };

  window.publishFacultyNote = withFallback(originals.publishFacultyNote, function () {
    var title = valueOf('fac-note-title');
    if (!title) {
      toast('Enter a syllabus note title first', 'info');
      return null;
    }
    return request('/api/faculty/notes', { method: 'POST', body: { title: title } }).then(function (payload) {
      element('fac-note-title').value = '';
      toast(payload.message || 'Note published to the student batch', 'success');
    });
  });

  window.handleAdminAddCourse = withFallback(originals.handleAdminAddCourse, function (event) {
    event.preventDefault();
    var payload = {
      title: valueOf('new-c-title'),
      category: valueOf('new-c-cat') || 'Development',
      withPlacements: valueOf('new-c-with'),
      withoutPlacements: valueOf('new-c-without'),
      duration: valueOf('new-c-dur') || '6 Months',
      instructor: valueOf('new-c-inst'),
      image: valueOf('new-c-img') || 'logo.png',
    };
    return request('/api/admin/courses', { method: 'POST', body: payload }).then(function (response) {
      if (event.target && event.target.reset) event.target.reset();
      toast(response.message || 'Course published to the catalog', 'success');
      return refreshCatalog().then(refreshAdminData);
    });
  });

  window.handleAdminAnnouncement = withFallback(originals.handleAdminAnnouncement, function (event) {
    event.preventDefault();
    var payload = {
      tag: 'Campus Alert',
      title: valueOf('ann-title'),
      body: valueOf('ann-body'),
    };
    return request('/api/admin/announcements', { method: 'POST', body: payload }).then(function (response) {
      if (event.target && event.target.reset) event.target.reset();
      toast(response.message || 'Announcement broadcast', 'success');
      return refreshAnnouncements();
    });
  });

  window.renderAdminData = function () {
    var result = typeof originals.renderAdminData === 'function'
      ? originals.renderAdminData.apply(this, arguments)
      : undefined;
    refreshAdminData().catch(function () {
      /* keep the locally rendered table */
    });
    return result;
  };

  // Certificates are registered with the backend on download so the printed
  // credential ID is the one the public verification page recognises.
  var issuedCredentials = {};

  window.downloadCertificateFile = function () {
    var args = arguments;
    var fallback = originals.downloadCertificateFile;
    var course = typeof activeCertCourse !== 'undefined' ? activeCertCourse : null;
    if (!readToken() || !currentUser || currentUser.role !== 'student' || !course) {
      return fallback.apply(window, arguments);
    }
    var issue = issuedCredentials[course.id]
      ? Promise.resolve(issuedCredentials[course.id])
      : request('/api/student/certificates', { method: 'POST', body: { courseId: course.id } })
        .then(function (payload) {
          issuedCredentials[course.id] = payload.data;
          return payload.data;
        });

    return issue
      .then(function (credential) {
        var idEl = element('cert-preview-id');
        if (idEl) idEl.textContent = credential.credentialId;
        var nameEl = element('cert-preview-name');
        if (nameEl) nameEl.textContent = credential.studentName;
        var input = element('cert-student-input');
        if (input) input.value = credential.studentName;
      })
      .catch(function (error) {
        toast(error.message || 'Certificate will be issued at the front desk.', 'info');
      })
      .finally(function () {
        return fallback.apply(window, args);
      });
  };

  // ------------------------------------------------------------- OTP request
  function bindOtpButton() {
    var group = element('stu-otp-group');
    if (!group) return;
    var buttons = group.querySelectorAll('button');
    Array.prototype.forEach.call(buttons, function (button) {
      if (button.textContent.trim().toLowerCase() !== 'send otp') return;
      button.removeAttribute('onclick');
      button.addEventListener('click', function () {
        var identifier = valueOf('stu-email');
        if (!identifier) {
          toast('Enter your email or roll ID first', 'info');
          return;
        }
        ensureApi().then(function (available) {
          if (!available) {
            toast('Demo OTP 515201 sent to registered mobile!', 'info');
            return;
          }
          request('/api/auth/otp/request', { method: 'POST', body: { identifier: identifier } })
            .then(function (payload) {
              var data = payload.data || {};
              toast(data.demoCode ? 'Demo OTP ' + data.demoCode + ' sent.' : 'OTP sent to your registered mobile.',
                'info');
            })
            .catch(function (error) {
              toast(error.message, 'info');
            });
        });
      });
    });
  }

  // ------------------------------------------------------- Catalog hydration
  function hydrateFromApi() {
    return ensureApi().then(function (available) {
      if (!available) return;
      var jobs = [];
      jobs.push(
        request('/api/courses').then(function (payload) {
          replaceArray('courses', payload.data || []);
        }),
      );
      jobs.push(
        request('/api/faculty').then(function (payload) {
          var items = (payload.data || []).map(function (member) {
            return {
              name: member.name,
              role: member.role,
              exp: member.experience,
              skills: member.skills,
            };
          });
          replaceArray('facultyMembers', items);
        }),
      );
      jobs.push(
        request('/api/announcements').then(function (payload) {
          var items = (payload.data || []).map(function (item) {
            return { tag: item.tag, title: item.title, desc: item.body };
          });
          replaceArray('announcements', items);
        }),
      );

      return Promise.all(jobs).then(function () {
        if (typeof window.renderHomeContent === 'function') window.renderHomeContent();
        if (typeof window.renderCatalog === 'function') window.renderCatalog(activeCategory() || 'All');
        if (typeof window.renderFacultyDirectory === 'function') window.renderFacultyDirectory();
        if (typeof window.renderAdminData === 'function') window.renderAdminData();
      });
    });
  }

  function restoreSession() {
    if (!readToken()) return Promise.resolve();
    return request('/api/auth/me')
      .then(function (payload) {
        storeUser(payload.data.user);
      })
      .catch(function () {
        setToken(null);
        storeUser(null);
      });
  }

  // --------------------------------------------------------------- Public API
  window.ChardhoAPI = {
    isAvailable: function () {
      return ensureApi();
    },
    get: function (path) {
      return request(path);
    },
    post: function (path, body) {
      return request(path, { method: 'POST', body: body });
    },
    patch: function (path, body) {
      return request(path, { method: 'PATCH', body: body });
    },
    currentUser: function () {
      return currentUser || readStoredUser();
    },
    token: readToken,
    signOut: function () {
      setToken(null);
      storeUser(null);
    },
  };

  currentUser = readStoredUser();

  // PWA shortcuts and shared links can target a page, e.g. /?page=verify.
  function openRequestedPage() {
    try {
      var params = new URLSearchParams(window.location.search);
      var page = params.get('page');
      var allowed = ['home', 'courses', 'faculty', 'verify', 'contact', 'portals', 'student', 'faculty-portal', 'admin'];
      if (page && allowed.indexOf(page) !== -1 && typeof window.switchPage === 'function') {
        window.switchPage(page);
      }
    } catch (err) {
      /* URLSearchParams unsupported: stay on home */
    }
  }

  window.addEventListener('DOMContentLoaded', function () {
    bindOtpButton();
    restoreSession().finally(hydrateFromApi).catch(function () {
      /* remain in offline demo mode */
    });
    openRequestedPage();
  });
})();
