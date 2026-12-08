$(function () {
  var date, dayName, day, month;
  var range = 270,
    sectionsDayName = 7,
    sectionsDay = 31,
    sectionsMonth = 12,
    charactersDayName = 3,
    charactersDay = 2,
    charactersMonth = 3,
    dayColor = '#FF2D55',
    monthColor = '#007AFF',
    dayNameColor = '#4CD964';

  var currentMode = 'clock';

  // Rotate the selected ring the correct amount and illuminate the active characters
  function rotateRing(input, sections, characters, ring, text, color) {
    var sectionWidth = range / sections;
    var initialRotation = 135 - (sectionWidth / 2);
    var rotateAmount = initialRotation - sectionWidth * (input - 1);
    var start = (characters * (input - 1)) + (input - 1) + 1;

    $(ring).css({
      'transform': 'rotate(' + rotateAmount + 'deg)'
    });

    $(text).children('span').css({
      'color': '#555',
      'text-shadow': 'none'
    });

    for (var i = start; i < start + characters; i++) {
      $(text).children('.char' + i).css({
        'color': color,
        'text-shadow': '0 0 8px ' + color + '55'
      });
    }
  }

  // Update the analog clock hands every second
  function updateClockHands() {
    var now = new Date();
    var seconds = now.getSeconds();
    var minutes = now.getMinutes();
    var hours = now.getHours();

    var secondsRotation = seconds * 6;
    var minutesRotation = minutes * 6 + (seconds / 10);
    var hoursRotation = (hours % 12) * 30 + (minutes / 2);

    $("#seconds").css('transform', 'rotate(' + secondsRotation + 'deg)');
    $("#minutes").css('transform', 'rotate(' + minutesRotation + 'deg)');
    $("#hours").css('transform', 'rotate(' + hoursRotation + 'deg)');

    // Refresh calendar dials automatically if midnight passes
    var currentDay = now.getDate();
    if (day !== undefined && currentDay !== day) {
      day = currentDay;
      month = now.getMonth() + 1;
      dayName = now.getDay() === 0 ? 7 : now.getDay();
      rotateRing(day, sectionsDay, charactersDay, '#r3', '.day-text', dayColor);
      rotateRing(month, sectionsMonth, charactersMonth, '#r2', '.month-text', monthColor);
      rotateRing(dayName, sectionsDayName, charactersDayName, '#r1', '.day-name-text', dayNameColor);
    }
  }

  function clockRotation() {
    updateClockHands();
    setInterval(updateClockHands, 1000);
  }

  // Animate weekly activity bars up to the current day of the week
  function loadBars() {
    for (var i = 1; i <= dayName; i++) {
      var newHeight = Math.floor(Math.random() * 75) + 15;
      $("#x" + i).css({
        'height': newHeight + 'px'
      });
    }
  }

  // Scale watch stage smoothly to fit smaller viewports
  function fitViewport() {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var baseWidth = 920;
    var baseHeight = 560;
    var scale = Math.min(vw / baseWidth, vh / baseHeight, 1);
    $("#watch-stage").css('transform', 'scale(' + scale + ')');
  }

  /* =========================================
     MODE SWITCHING (CLOCK <-> STOPWATCH)
     ========================================= */
  function setMode(mode) {
    if (currentMode === mode) return;
    currentMode = mode;

    var isStopwatch = mode === 'stopwatch';
    $('body').toggleClass('stopwatch-mode', isStopwatch);

    $('#btn-mode-clock')
      .toggleClass('active', !isStopwatch)
      .attr('aria-selected', String(!isStopwatch));
    $('#btn-mode-stopwatch')
      .toggleClass('active', isStopwatch)
      .attr('aria-selected', String(isStopwatch));

    $('#sw-center-content').attr('aria-hidden', String(!isStopwatch));
    $('#sw-rings-wrapper').attr('aria-hidden', String(!isStopwatch));
    $('#sw-panel').attr('aria-hidden', String(!isStopwatch));
  }

  $('#btn-mode-clock').on('click', function () {
    setMode('clock');
  });

  $('#btn-mode-stopwatch').on('click', function () {
    setMode('stopwatch');
  });

  $('#center-dial').on('click', function () {
    setMode(currentMode === 'clock' ? 'stopwatch' : 'clock');
  });

  /* =========================================
     STOPWATCH ENGINE (High-Precision RAF)
     ========================================= */
  var swRunning = false;
  var swStartTime = 0;
  var swAccumulated = 0;
  var swLastLapTotal = 0;
  var swLaps = [];
  var swRafId = null;

  var CIRC_SEC = 2 * Math.PI * 212;
  var CIRC_MIN = 2 * Math.PI * 163;
  var CIRC_LAP = 2 * Math.PI * 113;

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function formatCompact(ms) {
    var totalCs = Math.floor(ms / 10);
    var cs = totalCs % 100;
    var totalSec = Math.floor(totalCs / 100);
    var sec = totalSec % 60;
    var totalMin = Math.floor(totalSec / 60);
    var min = totalMin % 60;
    var hr = Math.floor(totalMin / 60);

    if (hr > 0) {
      return pad2(hr) + ':' + pad2(min) + ':' + pad2(sec) + '.' + pad2(cs);
    }
    return pad2(min) + ':' + pad2(sec) + '.' + pad2(cs);
  }

  function renderStopwatchDisplay(elapsedMs) {
    var totalCs = Math.floor(elapsedMs / 10);
    var cs = totalCs % 100;
    var totalSec = Math.floor(totalCs / 100);
    var sec = totalSec % 60;
    var totalMin = Math.floor(totalSec / 60);
    var min = totalMin % 60;
    var hr = Math.floor(totalMin / 60);

    var $mainTime = $('#sw-main-time');
    if (hr > 0) {
      $mainTime.addClass('has-hours').text(pad2(hr) + ':' + pad2(min) + ':' + pad2(sec));
    } else {
      $mainTime.removeClass('has-hours').text(pad2(min) + ':' + pad2(sec));
    }
    $('#sw-sub-time').text('.' + pad2(cs));

    // Smooth needle rotation (1 revolution per 60 seconds)
    var secFraction = (elapsedMs % 60000) / 60000;
    $('#sw-needle').css('transform', 'rotate(' + (secFraction * 360) + 'deg)');

    // Outer Seconds SVG Arc
    var secOffset = CIRC_SEC * (1 - secFraction);
    $('#sw-arc-sec').css('stroke-dashoffset', secOffset);

    // Middle Minutes SVG Arc (1 revolution per 60 minutes)
    var minFraction = (elapsedMs % 3600000) / 3600000;
    var minOffset = CIRC_MIN * (1 - minFraction);
    $('#sw-arc-min').css('stroke-dashoffset', minOffset);
  }

  function updateLapRing() {
    var lapCycle = (swLaps.length % 20) / 20;
    if (swLaps.length > 0 && swLaps.length % 20 === 0) {
      lapCycle = 1;
    }
    var lapOffset = CIRC_LAP * (1 - lapCycle);
    $('#sw-arc-lap').css('stroke-dashoffset', lapOffset);
    $('#sw-lbl-lap').text(swLaps.length + (swLaps.length === 1 ? ' LAP' : ' LAPS'));
  }

  function renderLapsList() {
    var $list = $('#sw-laps-list');
    if (swLaps.length === 0) {
      $list.empty();
      return;
    }

    var minSplit = Infinity;
    var maxSplit = -Infinity;
    if (swLaps.length >= 2) {
      for (var i = 0; i < swLaps.length; i++) {
        if (swLaps[i].split < minSplit) minSplit = swLaps[i].split;
        if (swLaps[i].split > maxSplit) maxSplit = swLaps[i].split;
      }
    }

    var html = '';
    for (var j = swLaps.length - 1; j >= 0; j--) {
      var lap = swLaps[j];
      var cls = 'sw-lap-row';
      if (swLaps.length >= 2 && minSplit !== maxSplit) {
        if (lap.split === minSplit) cls += ' lap-fastest';
        else if (lap.split === maxSplit) cls += ' lap-slowest';
      }
      html +=
        '<div class="' + cls + '">' +
        '<span>#' + pad2(lap.number) + '</span>' +
        '<span>' + formatCompact(lap.split) + '</span>' +
        '<span>' + formatCompact(lap.total) + '</span>' +
        '</div>';
    }
    $list.html(html);
  }

  function swTick() {
    if (!swRunning) return;
    var now = performance.now();
    var elapsed = swAccumulated + (now - swStartTime);
    renderStopwatchDisplay(elapsed);
    swRafId = requestAnimationFrame(swTick);
  }

  function swStartPause() {
    if (!swRunning) {
      swRunning = true;
      swStartTime = performance.now();
      $('body').removeClass('sw-paused').addClass('sw-running');
      $('#sw-status-tag').text('RUNNING');
      $('#sw-btn-start').addClass('is-running');
      $('#sw-start-icon').removeClass('fa-play').addClass('fa-pause');
      $('#sw-start-label').text('PAUSE');
      $('#sw-btn-lap').prop('disabled', false);
      $('#sw-btn-reset').prop('disabled', false);
      swRafId = requestAnimationFrame(swTick);
    } else {
      swRunning = false;
      swAccumulated += performance.now() - swStartTime;
      if (swRafId) cancelAnimationFrame(swRafId);
      $('body').removeClass('sw-running').addClass('sw-paused');
      $('#sw-status-tag').text('PAUSED');
      $('#sw-btn-start').removeClass('is-running');
      $('#sw-start-icon').removeClass('fa-pause').addClass('fa-play');
      $('#sw-start-label').text('RESUME');
      $('#sw-btn-lap').prop('disabled', true);
      renderStopwatchDisplay(swAccumulated);
    }
  }

  function swRecordLap() {
    if (!swRunning) return;
    var currentTotal = swAccumulated + (performance.now() - swStartTime);
    var split = currentTotal - swLastLapTotal;
    swLastLapTotal = currentTotal;

    swLaps.push({
      number: swLaps.length + 1,
      split: split,
      total: currentTotal
    });

    updateLapRing();
    renderLapsList();
  }

  function swReset() {
    swRunning = false;
    swStartTime = 0;
    swAccumulated = 0;
    swLastLapTotal = 0;
    swLaps = [];
    if (swRafId) cancelAnimationFrame(swRafId);

    $('body').removeClass('sw-running sw-paused');
    $('#sw-status-tag').text('READY');
    $('#sw-btn-start').removeClass('is-running');
    $('#sw-start-icon').removeClass('fa-pause').addClass('fa-play');
    $('#sw-start-label').text('START');
    $('#sw-btn-lap').prop('disabled', true);
    $('#sw-btn-reset').prop('disabled', true);

    renderStopwatchDisplay(0);
    updateLapRing();
    renderLapsList();
  }

  $('#sw-btn-start').on('click', swStartPause);
  $('#sw-btn-lap').on('click', swRecordLap);
  $('#sw-btn-reset').on('click', swReset);

  // Keyboard shortcuts when in Stopwatch mode
  $(document).on('keydown', function (e) {
    if (currentMode !== 'stopwatch') return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

    if (e.code === 'Space') {
      e.preventDefault();
      swStartPause();
    } else if (e.key === 'l' || e.key === 'L') {
      if (swRunning) {
        e.preventDefault();
        swRecordLap();
      }
    } else if (e.key === 'r' || e.key === 'R') {
      if (swAccumulated > 0 || swRunning) {
        e.preventDefault();
        swReset();
      }
    }
  });

  function init() {
    fitViewport();
    $(window).on('resize', fitViewport);

    // Split lettering for radial text previews and dials
    $(".center-preview").lettering();
    $(".day-name-preview").lettering();
    $(".day-name-text").lettering();
    $(".day-preview").lettering();
    $(".day-text").lettering();
    $(".month-preview").lettering();
    $(".month-text").lettering();

    $('.day-preview').fadeTo(10, 1);
    $('.month-preview').fadeTo(10, 1);
    $('.day-name-preview').fadeTo(10, 1);
    $('.center-preview').fadeTo(10, 1);

    // Extract current date values
    date = new Date();
    dayName = date.getDay();
    day = date.getDate();
    month = date.getMonth() + 1;
    if (dayName === 0) {
      dayName = 7;
    }

    // Staggered boot animation sequence
    setTimeout(function () {
      $('.day-preview').fadeTo(500, 0);
      $('.day-text').fadeTo(500, 1, function () {
        rotateRing(day, sectionsDay, charactersDay, '#r3', '.day-text', dayColor);
      });
    }, 500);

    setTimeout(function () {
      $('.month-preview').fadeTo(500, 0);
      $('.fa-cloud').fadeTo(500, 1);
      $('.temperature').fadeTo(500, 1);
      $('.bars').fadeTo(500, 1);
      $('.month-text').fadeTo(500, 1, function () {
        rotateRing(month, sectionsMonth, charactersMonth, '#r2', '.month-text', monthColor);
        loadBars();
      });
    }, 1000);

    setTimeout(function () {
      $('.day-name-preview').fadeTo(500, 0);
      $('.day-name-text').fadeTo(500, 1, function () {
        rotateRing(dayName, sectionsDayName, charactersDayName, '#r1', '.day-name-text', dayNameColor);
      });
    }, 1500);

    setTimeout(function () {
      $('.center-preview').fadeTo(500, 0);
      $('.head').fadeTo(500, 0);
      $('.torso').fadeTo(500, 0);
      $(".hand-container").fadeTo(500, 1);
    }, 2000);

    clockRotation();
  }

  init();
});
