define([
    'backbone',
    'application',
    'util'
    ],

    function(Backbone, App, util) {
        return Backbone.Marionette.ItemView.extend({

            ui: {
                faderKnob: '.fader__knob',
                switchKnob: '.switch__knob',
                button: '.button'
            },

            events: {
                'contextmenu @ui.switchKnob': 'showContextMenu',
                'contextmenu @ui.faderKnob': 'showContextMenu',
                'contextmenu @ui.button': 'showContextMenu'
            },

            styleParent: function(className) {
                this.$el.parent().addClass('module').addClass(className);
            },

            initialize: function() {
                this.dragging = null;
                this._viewId = _.uniqueId('moduleView');

                this._onMouseMove = _.throttle((e) => {
                    if(!_.isNull(this.dragging)) {
                        this.dragging.addClass('dragging');

                        if(this.dragging.hasClass('fader__knob')) {
                            this.calculateFaderMovement(this.dragging, e.pageY);
                        } else if(this.dragging.hasClass('switch__knob')) {
                            this.calculateSwitchMovement(this.dragging, e.pageY);
                        }
                    }
                }, 16);

                this._onMouseUp = () => {
                    if(this.dragging) {
                        this.dragging.removeClass('dragging');
                    }
                    this.dragging = null;
                };

                $(window).on('mousemove.' + this._viewId, this._onMouseMove);
                $(window).on('mouseup.' + this._viewId, this._onMouseUp);
            },

            onDestroy: function() {
                $(window).off('mousemove.' + this._viewId);
                $(window).off('mouseup.' + this._viewId);
            },

            bindFaders: function() {
                this.ui.faderKnob.mousedown((e) => {
                    this.dragging = $(e.currentTarget);
                    this.clickOffset = e.pageY - this.dragging.offset().top;
                    this._dragSlotHeight = this.dragging.parent().height();
                    this._dragSlotTop = this.dragging.parent().offset().top;
                });
            },

            calculateFaderMovement: function(el, yPos) {
                var position;
                var value;
                var slotTop = this._dragSlotTop;
                var faderCompensation = this.clickOffset / this._dragSlotHeight * 100;

                if((yPos - faderCompensation) < slotTop) {
                    position = -5;
                } else if(yPos > (slotTop + this._dragSlotHeight + faderCompensation)) {
                    position = 95;
                } else {
                    position = ((yPos - slotTop) / this._dragSlotHeight * 100) - faderCompensation;
                }

                el.css({
                    top: position + '%'
                });

                value = (100 - (position + 5)) / 100;

                this.triggerUpdate(el.data().param, value);
            },

            updateSwitchUI: function(el, param, newValue) {
                var switchObject = this.getSwitchObject(el);
                var offset = switchObject.getOffset(newValue);
                var positionIndex = 0;

                el.data('value', newValue);

                for(var i = 0; i < this.positions[param].length; i++) {
                    if(offset > this.positions[param][i]) {
                        positionIndex = i;
                    }
                }

                if(positionIndex !== -1) {
                    el.css({
                         bottom: this.positions[param][positionIndex] + (switchObject.switchThickness *
                             (1 / switchObject.switchPositions))
                    });
                }
            },

            setupSwitchPositions: function() {
                this.positions = {};
                this.ui.switchKnob.each((i, knob) => {
                    var positionArray = [];
                    var length = $(knob).data().length;
                    var multiplier = $(knob).parent().height() / length;
                    for(var j = 0; j < length; j++) {
                        positionArray.push((j * multiplier));
                    }
                    this.positions[$(knob).data('param')] = positionArray;
                });
            },

            bindSwitches: function() {
                this.$('.switch').mousedown((e) => {
                    this.dragging = $(e.currentTarget).find('.switch__knob');
                });
                this.$('.switch').click((e) => {
                    var el = $(e.currentTarget).find('.switch__knob');
                    if(el.data('length') !== 2) return;
                    var current = el.data('value');
                    var newValue = current === 0 ? 1 : 0;
                    el.data('value', newValue);
                    this.updateSwitchUI(el, el.data('param'), newValue);
                    this.triggerUpdate(el.data('param'), newValue);
                });
            },

            // Allow clicking labels next to a 3-position switch to jump directly to that position.
            bindRangeLabels: function(labelSelector, switchParam) {
                $(labelSelector).click((e) => {
                    var labels = $(labelSelector).toArray().reverse();
                    var idx = labels.indexOf(e.currentTarget);
                    if(idx < 0) return;
                    var el = this.$('[data-param="' + switchParam + '"]');
                    el.data('value', idx);
                    this.updateSwitchUI(el, switchParam, idx);
                    this.triggerUpdate(switchParam, idx);
                });
            },

            calculateSwitchMovement: function(el, yPos) {
                var switchObject = this.getSwitchObject(el);
                var mouseOffset = switchObject.switchBottom() - yPos;
                var newPosition = 0;

                for(var j = 0; j < el.data('length'); j++) {
                    if(mouseOffset > this.positions[el.data('param')][j]) {
                        newPosition = j;
                    }
                }
                el.css({
                    bottom: this.positions[el.data('param')][newPosition] +
                        0.5 * switchObject.switchThickness
                });

                if(el.data('value') !== newPosition) {
                    el.data('value', newPosition);
                    this.triggerUpdate(el.data().param, newPosition);
                }
            },

            getSwitchObject: function(el) {
                return {
                    switchThickness: el.height(),
                    switchHeight: el.parent().height(),
                    switchBottom: function() { return el.parent().offset().top + this.switchHeight; },
                    switchPositions: el.data('length'),
                    multiplier: function() { return this.switchHeight / this.switchPositions; },
                    getOffset: function(newValue) {
                        return newValue === 0 ? 0 : this.multiplier() * newValue +
                            (1 / this.switchPositions * newValue * this.switchThickness);
                    }
                };
            },

            bindButtons: function() {
                this.ui.button.click(function(e) {
                    this.triggerButton($(e.currentTarget));
                }.bind(this));
            },

            setupButtonState: function(el, value) {
                el.toggleClass('pressed', !!value);
                el.siblings('.led').toggleClass('led--lit', !!value);
                el.data('value', value);
                if(el.hasClass('js-chorus') &&  value === 1) {
                    el.parent().siblings().children().removeClass('pressed led--lit');
                } else if(!el.hasClass('js-chorus')) {
                    this.triggerUpdate(el.data().param, value);
                }

            },

            triggerButton: function(button, value) {
                var data = button.data();
                var newValue;

                if(button.hasClass('js-chorus')) {
                    if(button.hasClass('pressed')) return;
                    button.parent().siblings().children().removeClass('pressed led--lit').data('value', 0);
                }
                button.toggleClass('pressed');
                button.siblings('.led').toggleClass('led--lit');
                newValue = (data.value + 1) % 2;
                button.data('value', newValue);
                this.triggerUpdate(data.param, data.value);
            },

            triggerUpdate: function(param, value) {
                var update = {
                    param: param,
                    value: value
                };

                this.trigger('update', update);
            },

            updateUIState: function(param, value) {
                var el = $('[data-param="' + param + '"]');

                if(el.hasClass('fader__knob')) {
                    this.setupFaderPosition(el, value);
                } else if(el.hasClass('switch__knob')) {
                    this.setupSwitchPosition(el, value);
                } else if(el.hasClass('button')) {
                    this.setupButtonState(el, value);
                }
            },

            setupFaderPosition: function(el, value) {
                this.slotHeight = el.parent().height();
                this.slotTop = el.parent().offset().top;
                this.faderThickness = el.height();

                var topPercentOffset = 1 - value;
                var topPxOffset = (topPercentOffset * this.slotHeight) -
                    (0.5 * this.faderThickness);

                el.css({
                    top: topPxOffset
                });
            },

            setupSwitchPosition: function(el, value) {
                var param = el.data().param;
                this.updateSwitchUI(el, param, value);
            },

            showContextMenu: function(e) {
                var midiChannel = Backbone.Wreqr.radio.channel('midi');
                if(!midiChannel.reqres.request('input')) return;

                var param = $(e.currentTarget).data().param;
                var parsedParam = util.parseParamName(param);

                var options = {
                    offsetX: 50,
                    param: parsedParam
                };

                var CC = midiChannel.reqres.request('midiAssignment', param);

                if(_.isUndefined(CC)) {
                    options.assignment = 'Un-assigned';
                    options.menuOptions = [
                        {
                            name: 'Assign...',
                            event: 'assign:' + param
                        }
                    ];
                } else {
                    options.assignment = 'CC# ' + CC;
                    options.menuOptions = [
                        {
                            name: 'Re-assign...',
                            event: 'assign:' + param
                        }
                    ];
                }
                App.contextMenu.setup(options);
                App.contextMenu.rightClickHandler(e);
                e.preventDefault();
            }

        });
    });
