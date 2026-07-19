jQuery(document).ready(function($) {
    // ===== Dark mode toggle =====
    (function() {
        const $wrap = $('.wrap').first();
        let stored;
        try {
            stored = localStorage.getItem('sniffpress_theme');
        } catch (e) {
            stored = null;
        }
        if (stored === 'dark') {
            $wrap.addClass('sp-dark-mode');
        }
        $('#sp-theme-toggle').on('click', function() {
            $wrap.toggleClass('sp-dark-mode');
            const isDark = $wrap.hasClass('sp-dark-mode');
            try {
                localStorage.setItem('sniffpress_theme', isDark ? 'dark' : 'light');
            } catch (e) {}
        });
    })();

    // Clear search field
    $('.clear-search').on('click', function() {
        $('#search-string').val('').focus();
    });

    // Select all/none functionality
    $('.select-all').on('click', function() {
        $('#search-location option').prop('selected', true);
    });

    $('.select-none').on('click', function() {
        $('#search-location option').prop('selected', false);
    });

    // Parse and display exclusion patterns as tags
    function updateExcludeTags() {
        const input = $('#exclude-patterns');
        const container = $('#exclude-tags-container');
        const patterns = input.val().split(',').map(p => p.trim()).filter(p => p.length > 0);
        
        container.empty();
        
        patterns.forEach(pattern => {
            if (pattern) {
                const tag = $('<div class="exclude-tag"></div>');
                tag.text(pattern);
                
                const removeBtn = $('<span class="exclude-tag-remove dashicons dashicons-no-alt"></span>');
                removeBtn.on('click', function(e) {
                    e.stopPropagation();
                    const currentPatterns = input.val().split(',').map(p => p.trim()).filter(p => p.length > 0);
                    const newPatterns = currentPatterns.filter(p => p !== pattern);
                    input.val(newPatterns.join(', '));
                    updateExcludeTags();
                });
                
                tag.append(removeBtn);
                container.append(tag);
            }
        });
    }
    
    // Initialize exclude tags
    updateExcludeTags();
    
    // Update tags when input changes (with debounce)
    let excludeTimer;
    $('#exclude-patterns').on('input', function() {
        clearTimeout(excludeTimer);
        excludeTimer = setTimeout(updateExcludeTags, 300);
    });
    
    // Add pattern when pressing comma
    $('#exclude-patterns').on('keydown', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            updateExcludeTags();
        }
    });
    
    // Add exclude pattern when input loses focus
    $('#exclude-patterns').on('blur', function() {
        updateExcludeTags();
    });

    // Reset form
    $('.reset-form').on('click', function() {
        $('#sniffpress-form')[0].reset();
        $('#search-location option').prop('selected', false);
        
        $('#search-results').html(`
            <div class="welcome-message">
                <h3>` + (sniffpWpVars.string_13 || 'Welcome to SniffPress!') + `</h3>
                <p>` + (sniffpWpVars.string_14 || 'Enter your search criteria above to find text strings in your theme and plugin files.') + `</p>
                <div class="welcome-tips">
                    <h4>` + (sniffpWpVars.string_15 || 'Quick Tips:') + `</h4>
                    <ul>
                        <li>` + (sniffpWpVars.string_16 || 'Select specific themes or plugins to narrow your search') + `</li>
                        <li>` + (sniffpWpVars.string_17 || 'Use regular expressions for advanced pattern matching') + `</li>
                        <li>` + (sniffpWpVars.string_18 || 'Filter by file type to focus on specific file formats') + `</li>
                        <li>` + (sniffpWpVars.string_19 || 'Set file size limits for faster searches on large codebases') + `</li>
                        <li>` + (sniffpWpVars.string_20 || 'Use exclusion patterns to skip vendor folders and cache directories') + `</li>
                    </ul>
                </div>
            </div>
        `).removeClass('has-results');
        
        // Reset new fields to defaults
        $('#max-file-size').val('2');
        $('#max-results').val('200');
        $('#exclude-patterns').val('node_modules, vendor, .git, cache');
        updateExcludeTags();
        
        $('#search-string').focus();
    });

    // Form submission
    $('#sniffpress-form').on('submit', function(e) {
        e.preventDefault();
        
        // Validation for new fields
        const maxFileSize = parseFloat($('#max-file-size').val());
        const maxResults = parseInt($('#max-results').val());
        
        if (isNaN(maxFileSize) || maxFileSize < 0.1 || maxFileSize > 50) {
            alert(sniffpWpVars.string_6 || 'Please enter a valid file size between 0.1 and 50 MB.');
            $('#max-file-size').focus();
            return false;
        }
        
        if (isNaN(maxResults) || maxResults < 10 || maxResults > 1000) {
            alert(sniffpWpVars.string_7 || 'Please enter a valid max results between 10 and 1000.');
            $('#max-results').focus();
            return false;
        }
        
        // Process exclusion patterns
        const excludePatterns = $('#exclude-patterns').val()
            .split(',')
            .map(p => p.trim())
            .filter(p => p.length > 0);
        
        var formData = {
            action: 'sniffp_search',
            _wpnonce: sniffpWpVars.nonce,
            search_string: $('#search-string').val(),
            search_locations: $('#search-location').val() || [],
            case_sensitive: $('#case-sensitive').is(':checked') ? 1 : 0,
            regex_search: $('#regex-search').is(':checked') ? 1 : 0,
            whole_word: $('#whole-word').is(':checked') ? 1 : 0,
            file_types: $('input[name="file_types[]"]:checked').map(function() {
                return this.value;
            }).get(),
            // New fields
            max_file_size: maxFileSize,
            max_results: maxResults,
            exclude_patterns: excludePatterns
        };

        // Validation for existing fields
        if (!formData.search_string.trim()) {
            alert(sniffpWpVars.string_1);
            return;
        }
        
        if (formData.search_locations.length === 0) {
            alert(sniffpWpVars.string_2);
            return;
        }
        
        // Show loading state with enhanced feedback
        $('#search-results').html(`
            <div class="loading">
                <span class="spinner is-active"></span>
                <span>` + sniffpWpVars.string_3 + `</span>
                <div class="search-info">
                    <small>` + (sniffpWpVars.string_8 || 'Limits applied: Max file size: ') + `${maxFileSize}MB, Max results: ${maxResults}</small>
                    ${excludePatterns.length > 0 ? `<small>` + (sniffpWpVars.string_9 || 'Excluding: ') + `${excludePatterns.join(', ')}</small>` : ''}
                </div>
            </div>
        `);
        
        // AJAX request
        $.ajax({
            url: sniffpWpVars.ajaxurl,
            type: 'POST',
            dataType: 'json',
            data: formData,
            beforeSend: function() {
                // Add timestamp for tracking
                $('#search-results .loading').data('start-time', new Date().getTime());

                // Scroll to results
                $('html, body').animate({
                    scrollTop: $('#search-results').offset().top - 20
                }, 500);
            },
            success: function(response) {
                if (response.success) {
                    if (response.data.includes('no-results')) {
                        // Fade in no results message
                        $('#search-results').html(response.data).hide().fadeIn(300);

                        // Scroll to results even for no results
                        $('html, body').animate({
                            scrollTop: $('#search-results').offset().top - 20
                        }, 500);
                    } else {
                        // Calculate search time if available
                        let searchInfo = '';
                        const startTime = $('#search-results .loading').data('start-time');
                        if (startTime) {
                            const endTime = new Date().getTime();
                            const searchTime = ((endTime - startTime) / 1000).toFixed(2);
                            searchInfo = `<div class="search-stats">
                                <small>` + (sniffpWpVars.string_10 || 'Search completed in') + ` ${searchTime}s</small>
                            </div>`;
                        }
                        
                        // Count results (grouped structure: read from data-total on wrapper)
                        const $data = $(response.data);
                        const $wrapper = $data.filter('.sp-results-groups').length ? $data.filter('.sp-results-groups') : $data.find('.sp-results-groups');
                        const resultCount = parseInt($wrapper.attr('data-total'), 10) || $data.find('.result-item').length;
                        
                        // Check if max results limit was hit
                        let limitNotice = '';
                        if (resultCount >= maxResults) {
                            limitNotice = `<div class="notice notice-warning notice-inline">
                                <p>` + (sniffpWpVars.string_11 || 'Maximum results limit reached. Try narrowing your search.') + `</p>
                            </div>`;
                        }
                        
                        // Animate results appearance
                        $('#search-results')
                            .html(limitNotice + 
                                  '<div class="results-header">' + sniffpWpVars.string_4 + ' ' + 
                                  resultCount + 
                                  ' matches:</div>' + 
                                  searchInfo + 
                                  response.data)
                            .hide()
                            .fadeIn(300);
            
                        // Scroll to results
                        $('html, body').animate({
                            scrollTop: $('#search-results').offset().top - 20
                        }, 500);
                    }
                } else {
                    $('#search-results')
                        .html('<div class="notice notice-error">' + response.data + '</div>')
                        .hide()
                        .fadeIn(300);

                    // Scroll to error message
                    $('html, body').animate({
                        scrollTop: $('#search-results').offset().top - 20
                    }, 500);
                }
            },
            error: function(xhr) {
                var errorMessage = sniffpWpVars.string_5;
                try {
                    var jsonResponse = JSON.parse(xhr.responseText);
                    if (jsonResponse.data) {
                        errorMessage = jsonResponse.data;
                    }
                } catch (e) {}
                
                $('#search-results').html(`
                    <div class="notice notice-error">
                        <p>${errorMessage}</p>
                        ${xhr.status === 0 ? '<p><small>' + (sniffpWpVars.string_12 || 'Request timed out. Try reducing max file size or using more specific exclude patterns.') + '</small></p>' : ''}
                    </div>
                `);
    
                // Scroll to error
                $('html, body').animate({
                    scrollTop: $('#search-results').offset().top - 20
                }, 500);
            },
            complete: function() {
                // Remove start time data
                $('#search-results .loading').removeData('start-time');
            }
        });
    });

    // Handle clicking on result items
    $(document).on('click', '.result-item', function(e) {
        // Don't interfere with the default link behavior
        if (!$(e.target).is('a') && !$(e.target).parents('a').length && !$(e.target).hasClass('exclude-tag-remove')) {
            $(this).find('.file-link')[0].click();
        }
    });

    // Collapsible group toggles (source-level: theme/plugin)
    $(document).on('click', '.sp-group-toggle', function() {
        const $group = $(this).closest('.sp-source-group');
        const isOpen = $group.hasClass('is-open');
        $group.toggleClass('is-open', !isOpen);
        $(this).attr('aria-expanded', !isOpen);
    });

    // Collapsible group toggles (file-level)
    $(document).on('click', '.sp-file-toggle', function() {
        const $file = $(this).closest('.sp-file-group');
        const isOpen = $file.hasClass('is-open');
        $file.toggleClass('is-open', !isOpen);
        $(this).attr('aria-expanded', !isOpen);
    });

    // Add hover effects
    $(document).on('mouseenter', '.result-item', function() {
        $(this).css('cursor', 'pointer');
    }).on('mouseleave', '.result-item', function() {
        $(this).css('cursor', '');
    });
    
    // Quick tips on focus
    $('#max-file-size, #max-results').on('focus', function() {
        $(this).addClass('highlight-field');
    }).on('blur', function() {
        $(this).removeClass('highlight-field');
    });

    // ===== Live match counter (debounced preview count) =====
    let liveCountTimer;
    let liveCountXhr;
    const $liveCount = $('#live-match-count');

    function renderLiveCount(state, payload) {
        $liveCount.removeClass('is-loading has-matches no-matches is-capped is-idle');

        if (state === 'idle') {
            $liveCount.addClass('is-idle').html('');
            return;
        }

        if (state === 'loading') {
            $liveCount.addClass('is-loading').html(
                '<span class="lmc-spinner"></span><span>' + (sniffpWpVars.string_21 || 'Searching...') + '</span>'
            );
            return;
        }

        if (state === 'error') {
            $liveCount.html('');
            return;
        }

        const count = payload.count || 0;

        if (count === 0) {
            $liveCount.addClass('no-matches').html(
                '<span class="lmc-dot"></span><span>' + (sniffpWpVars.string_24 || 'No matches') + '</span>'
            );
            return;
        }

        if (payload.capped) {
            $liveCount.addClass('has-matches is-capped').html(
                '<span class="lmc-dot"></span><span>' + (sniffpWpVars.string_25 || '500+ matches (refine your search)') + '</span>'
            );
            return;
        }

        const label = count === 1 ? (sniffpWpVars.string_22 || 'match') : (sniffpWpVars.string_23 || 'matches');
        $liveCount.addClass('has-matches').html(
            '<span class="lmc-dot"></span><span>' + count + ' ' + label + '</span>'
        );
    }

    function requestLiveCount() {
        const searchString = $('#search-string').val().trim();
        const searchLocations = $('#search-location').val() || [];

        if (searchString.length < 2 || searchLocations.length === 0) {
            renderLiveCount('idle');
            return;
        }

        if (liveCountXhr) {
            liveCountXhr.abort();
        }

        renderLiveCount('loading');

        liveCountXhr = $.ajax({
            url: sniffpWpVars.ajaxurl,
            type: 'POST',
            dataType: 'json',
            data: {
                action: 'sniffp_preview_count',
                _wpnonce: sniffpWpVars.nonce,
                search_string: searchString,
                search_locations: searchLocations,
                case_sensitive: $('#case-sensitive').is(':checked') ? 1 : 0,
                regex_search: $('#regex-search').is(':checked') ? 1 : 0,
                whole_word: $('#whole-word').is(':checked') ? 1 : 0,
                file_types: $('input[name="file_types[]"]:checked').map(function() {
                    return this.value;
                }).get(),
                exclude_patterns: $('#exclude-patterns').val().split(',').map(p => p.trim()).filter(p => p.length > 0)
            },
            success: function(response) {
                if (response.success) {
                    if (response.data.empty) {
                        renderLiveCount('idle');
                    } else {
                        renderLiveCount('result', response.data);
                    }
                } else {
                    renderLiveCount('error');
                }
            },
            error: function(xhr, status) {
                if (status !== 'abort') {
                    renderLiveCount('error');
                }
            }
        });
    }

    function debouncedLiveCount() {
        clearTimeout(liveCountTimer);
        liveCountTimer = setTimeout(requestLiveCount, 400);
    }

    $('#search-string').on('input', debouncedLiveCount);
    $('#search-location').on('change', debouncedLiveCount);
    $('#case-sensitive, #regex-search, #whole-word').on('change', debouncedLiveCount);
    $(document).on('change', 'input[name="file_types[]"]', debouncedLiveCount);
    $('#exclude-patterns').on('input', debouncedLiveCount);

    $('.clear-search').on('click', function() {
        renderLiveCount('idle');
    });

    $('.reset-form').on('click', function() {
        renderLiveCount('idle');
    });
});