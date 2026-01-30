from datetime import datetime
import logging
import re
from time import sleep

from odoo import models, fields, api, tools, release, release, SUPERUSER_ID
from odoo.exceptions import ValidationError, UserError
from passlib import pwd
from random import choice

from odoo.tools.populate import compute
from .server import get_default_server
from .settings import debug
import time
import humanize
import requests
import json
logger = logging.getLogger(__name__)


#: Fields allowed to be changed by user.
USER_PERMITTED_FIELDS = [
    'open_reference', 'missed_calls_notify', 'call_popup_is_enabled',
    'call_popup_is_sticky', 'dial_timeout', 'phone', 'mobile','is_login','login_exten','is_dnd','is_cfw','is_cw',
    'cfw_ring_timer','cfw_timer','cfw_type','cfw_dst','sip_name','is_spy','aa_ring_time',
]


class PbxUser(models.Model):
    _name = 'asterisk_plus.user'
    _inherit = 'mail.thread'
    _description = 'Asterisk User'

    active = fields.Boolean(default=True, tracking=True)
    exten = fields.Char()
    user = fields.Many2one('res.users', required=False,
                           ondelete='cascade',
                           # Exclude shared users
                           domain=[('share', '=', False)])
    name = fields.Char(related='user.name', readonly=True)
    phone = fields.Char(related='user.phone', readonly=False,
        help="User's phone from res.partner contact, change is reflected there.")
    phone_normalized = fields.Char(related='user.phone_normalized', readonly=True)
    mobile = fields.Char(related='user.mobile', readonly=False,
        help="User's mobile from res.partner contact, change is reflected there.")
    mobile_normalized = fields.Char(related='user.mobile_normalized', readonly=True)
    did_number = fields.Char('DID Number')
    callerid_number = fields.Char('CallerID Number')
    #: Server where the channel is defined.
    server = fields.Many2one('asterisk_plus.server', required=True,
                             ondelete='restrict', default=get_default_server)
    generate_sip_peers = fields.Boolean(related='server.generate_sip_peers')
    channels = fields.One2many('asterisk_plus.user_channel',
                               inverse_name='asterisk_user')
    originate_vars = fields.Text(string='Channel Variables')
    open_reference = fields.Boolean(
        default=True,
        help='Open reference form on incoming calls.')
    user_call_count = fields.Integer(compute='_get_call_count', string='Calls')
    missed_calls_notify = fields.Boolean(
        default=True,
        help='Notify user on missed calls.')
    call_popup_is_enabled = fields.Boolean(
        default=True,
        string='Call Popup')
    call_popup_is_sticky = fields.Boolean(
        default=False,
        string='Popup Is Sticky')
    # FAGI settings
    dial_timeout = fields.Integer(default=30, required=True)
    record_calls = fields.Boolean()
    status = fields.Char(string='Status')
    ip_address = fields.Char(string='IP Address')
    state_icon = fields.Char()
    last_update = fields.Char(compute='_get_last_update')
    timestamp = fields.Datetime()
    is_login = fields.Boolean()
    is_dnd = fields.Boolean(string="DND Active")
    is_cfw = fields.Boolean(string="CFW Active")
    cfw_ring_timer = fields.Selection(string="Call Forward Ring Time",selection=[
        ('0', 'Default'),
        ('1', '1'), ('2', '2'), ('3', '3'), ('4', '4'), ('5', '5'), ('6', '6'), ('7', '7'), ('8', '8'), ('9', '9'), ('10', '10'),
        ('11', '11'), ('12', '12'), ('13', '13'), ('14', '14'), ('15', '15'), ('16', '16'), ('17', '17'), ('18', '18'), ('19', '19'), ('20', '20'),
        ('21', '21'), ('22', '22'), ('23', '23'), ('24', '24'), ('25', '25'), ('26', '26'), ('27', '27'), ('28', '28'),
        ('29', '29'), ('30', '30'),
        ('31', '31'), ('32', '32'), ('33', '33'), ('34', '34'), ('35', '35'), ('36', '36'), ('37', '37'), ('38', '38'),
        ('39', '39'), ('40', '40'),
        ('41', '41'), ('42', '42'), ('43', '43'), ('44', '44'), ('45', '45'), ('46', '46'), ('47', '47'), ('48', '48'),
        ('49', '49'), ('50', '50'),
        ('51', '51'), ('52', '52'), ('53', '53'), ('54', '54'), ('55', '55'), ('56', '56'), ('57', '57'), ('58', '58'),
        ('59', '59'), ('60', '60'),
        ('61', '61'), ('62', '62'), ('63', '63'), ('64', '64'), ('65', '65'), ('66', '66'), ('67', '67'), ('68', '68'),
        ('69', '69'), ('70', '70'),
        ('71', '71'), ('72', '72'), ('73', '73'), ('74', '74'), ('75', '75'), ('76', '76'), ('77', '77'), ('78', '78'),
        ('79', '79'), ('80', '80'),
        ('81', '81'), ('82', '82'), ('83', '83'), ('84', '84'), ('85', '85'), ('86', '86'), ('87', '87'), ('88', '88'),
        ('89', '89'), ('90', '90'),
        ('91', '91'), ('92', '92'), ('93', '93'), ('94', '94'), ('95', '95'), ('96', '96'), ('97', '97'), ('98', '98'),
        ('99', '99'), ('100', '100'),
        ('101', '101'), ('102', '102'), ('103', '103'), ('104', '104'), ('105', '105'), ('106', '106'), ('107', '107'), ('108', '108'),
        ('109', '109'), ('110', '110'),
        ('111', '111'), ('112', '112'), ('113', '113'), ('114', '114'), ('115', '115'), ('116', '116'), ('117', '117'), ('118', '118'),
        ('119', '119'), ('120', '120')
    ], index=True, default='0')
    cfw_timer = fields.Selection(string="Ring Time", selection=[
        ('0', 'Default'),
        ('1', '1'), ('2', '2'), ('3', '3'), ('4', '4'), ('5', '5'), ('6', '6'), ('7', '7'), ('8', '8'), ('9', '9'), ('10', '10'),
        ('11', '11'), ('12', '12'), ('13', '13'), ('14', '14'), ('15', '15'), ('16', '16'), ('17', '17'), ('18', '18'), ('19', '19'), ('20', '20'),
        ('21', '21'), ('22', '22'), ('23', '23'), ('24', '24'), ('25', '25'), ('26', '26'), ('27', '27'), ('28', '28'),
        ('29', '29'), ('30', '30'),
        ('31', '31'), ('32', '32'), ('33', '33'), ('34', '34'), ('35', '35'), ('36', '36'), ('37', '37'), ('38', '38'),
        ('39', '39'), ('40', '40'),
        ('41', '41'), ('42', '42'), ('43', '43'), ('44', '44'), ('45', '45'), ('46', '46'), ('47', '47'), ('48', '48'),
        ('49', '49'), ('50', '50'),
        ('51', '51'), ('52', '52'), ('53', '53'), ('54', '54'), ('55', '55'), ('56', '56'), ('57', '57'), ('58', '58'),
        ('59', '59'), ('60', '60'),
        ('61', '61'), ('62', '62'), ('63', '63'), ('64', '64'), ('65', '65'), ('66', '66'), ('67', '67'), ('68', '68'),
        ('69', '69'), ('70', '70'),
        ('71', '71'), ('72', '72'), ('73', '73'), ('74', '74'), ('75', '75'), ('76', '76'), ('77', '77'), ('78', '78'),
        ('79', '79'), ('80', '80'),
        ('81', '81'), ('82', '82'), ('83', '83'), ('84', '84'), ('85', '85'), ('86', '86'), ('87', '87'), ('88', '88'),
        ('89', '89'), ('90', '90'),
        ('91', '91'), ('92', '92'), ('93', '93'), ('94', '94'), ('95', '95'), ('96', '96'), ('97', '97'), ('98', '98'),
        ('99', '99'), ('100', '100'),
        ('101', '101'), ('102', '102'), ('103', '103'), ('104', '104'), ('105', '105'), ('106', '106'), ('107', '107'), ('108', '108'),
        ('109', '109'), ('110', '110'),
        ('111', '111'), ('112', '112'), ('113', '113'), ('114', '114'), ('115', '115'), ('116', '116'), ('117', '117'), ('118', '118'),
        ('119', '119'), ('120', '120')
    ], index=True, default='0')
    cfw_type = fields.Selection(selection=[
        ('no', 'No Call Forward'), ('CF', 'Call Forward All'),
        ('CFB', 'Call Forward Busy'), ('CFU', 'Call Forward No Answer/Unavailable')], index=True, default='no', string="CFW Type")
    is_cw = fields.Boolean(string="CW Active")
    cfw_dst = fields.Char(string="Forwarding To:")
    sip_name = fields.Char()
    is_spy = fields.Boolean(compute="_get_is_spy")
    soft_phone_path = fields.Char(string="SoftPhone Path",
                                help="Path to SoftPhone executable for this user (e.g., C:\\Program Files\\MicroSIP\\microsip.exe)")
    # microsip_autostart = fields.Boolean(string="Auto-start MicroSIP", default=True)
    auto_answer = fields.Boolean(string="Automatic Answer", default=False)
    microsip_last_status = fields.Char(string="Last Connection Status")
    aa_ring_time = fields.Selection(string="Ring Time", selection=[
        ('0', 'Default'),
        ('1', '1'), ('2', '2'), ('3', '3'), ('4', '4'), ('5', '5'), ('6', '6'), ('7', '7'), ('8', '8'), ('9', '9'), ('10', '10'),
        ('11', '11'), ('12', '12'), ('13', '13'), ('14', '14'), ('15', '15'), ('16', '16'), ('17', '17'), ('18', '18'), ('19', '19'), ('20', '20'),
        ('21', '21'), ('22', '22'), ('23', '23'), ('24', '24'), ('25', '25'), ('26', '26'), ('27', '27'), ('28', '28'),
        ('29', '29'), ('30', '30'),
        ('31', '31'), ('32', '32'), ('33', '33'), ('34', '34'), ('35', '35'), ('36', '36'), ('37', '37'), ('38', '38'),
        ('39', '39'), ('40', '40'),
        ('41', '41'), ('42', '42'), ('43', '43'), ('44', '44'), ('45', '45'), ('46', '46'), ('47', '47'), ('48', '48'),
        ('49', '49'), ('50', '50'),
        ('51', '51'), ('52', '52'), ('53', '53'), ('54', '54'), ('55', '55'), ('56', '56'), ('57', '57'), ('58', '58'),
        ('59', '59'), ('60', '60'),
        ('61', '61'), ('62', '62'), ('63', '63'), ('64', '64'), ('65', '65'), ('66', '66'), ('67', '67'), ('68', '68'),
        ('69', '69'), ('70', '70'),
        ('71', '71'), ('72', '72'), ('73', '73'), ('74', '74'), ('75', '75'), ('76', '76'), ('77', '77'), ('78', '78'),
        ('79', '79'), ('80', '80'),
        ('81', '81'), ('82', '82'), ('83', '83'), ('84', '84'), ('85', '85'), ('86', '86'), ('87', '87'), ('88', '88'),
        ('89', '89'), ('90', '90'),
        ('91', '91'), ('92', '92'), ('93', '93'), ('94', '94'), ('95', '95'), ('96', '96'), ('97', '97'), ('98', '98'),
        ('99', '99'), ('100', '100'),
        ('101', '101'), ('102', '102'), ('103', '103'), ('104', '104'), ('105', '105'), ('106', '106'), ('107', '107'), ('108', '108'),
        ('109', '109'), ('110', '110'),
        ('111', '111'), ('112', '112'), ('113', '113'), ('114', '114'), ('115', '115'), ('116', '116'), ('117', '117'), ('118', '118'),
        ('119', '119'), ('120', '120'),
    ], index=True, default='0')

    login_exten = fields.Char()
    _sql_constraints = [
        ('exten_uniq', 'unique (exten,server)',
         'This phone extension is already used!'),
        ('user_uniq', 'unique ("user",server)',
         'This user is already defined!'),
    ]

    @api.model_create_multi
    def create(self, vals_list):
        pbx_users = super(PbxUser, self).create(vals_list)
        if pbx_users and not self.env.context.get('no_clear_cache'):
            if release.version_info[0] >= 17:
                self.env.registry.clear_cache()
            else:
                self.clear_caches()
        for pbx_user in pbx_users:
            if pbx_user.user and not pbx_user.user.has_group('asterisk_plus.group_asterisk_user'):
                group_asterisk_user = self.env.ref('asterisk_plus.group_asterisk_user')
                group_asterisk_user.write({'users': [(4, pbx_user.user.id)]})
        print(pbx_users)
        return pbx_users

    def write(self, vals):
        if not (self.env.user.has_group(
                'asterisk_plus.group_asterisk_admin') or
                self.env.user.id == SUPERUSER_ID):
            # User can only change some fields.
            restricted_fields = set(vals.keys()) - set(USER_PERMITTED_FIELDS)
            if restricted_fields:
                raise ValidationError(
                    'Fields {} not allowed to be changed by user!'.format(
                        ', '.join(restricted_fields)))
        group_asterisk_user = self.env.ref('asterisk_plus.group_asterisk_user')
        if 'user' in vals.keys():
            group_asterisk_user.with_context(install_mode=True).write({'users': [(3, self.user.id)]})
        user = super(PbxUser, self).write(vals)
        if 'user' in vals.keys() and not self.user.has_group('asterisk_plus.group_asterisk_user'):
            group_asterisk_user.write({'users': [(4, self.user.id)]})
        if user and not self.env.context.get('no_clear_cache'):
            if release.version_info[0] >= 17:
                self.env.registry.clear_cache()
            else:
                self.clear_caches()
        return user

    def unlink(self):
        group_asterisk_user = self.env.ref('asterisk_plus.group_asterisk_user')
        group_asterisk_user.with_context(install_mode=True).write({'users': [(3, self.user.id)]})
        res = super(PbxUser, self).unlink()
        if res and not self.env.context.get('no_clear_cache'):
            if release.version_info[0] >= 17:
                self.env.registry.clear_cache()
            else:
                self.clear_caches()
        return res

    @api.model
    def has_asterisk_plus_group(self, user=None):
        """Used from actions.js to check if Odoo user is enabled to
        use Asterisk applications in order to start a bus listener.
        """
        if not user:
            user = self.env.user
        if (user.has_group('asterisk_plus.group_asterisk_admin') or
                user.has_group(
                    'asterisk_plus.group_asterisk_user')):
            return True

    def _get_originate_vars(self):
        self.ensure_one()
        res = set([
            '__REALCALLERIDNUM={}'.format(self.exten),
            '__CALLERIDNUMINTERNAL={}'.format(self.exten),
        ])
        try:
            if self.originate_vars:
                res.update([k for k in self.originate_vars.split('\n') if k])
        except Exception:
            logger.exception('Get originate vars error:')
        return list(res)

    def dial_user(self):
        self.ensure_one()
        self.env.user.asterisk_users[0].server.originate_call(
            self.exten, model='asterisk_plus.user', res_id=self.id)

    def open_user_form(self):
        if self.env.user.has_group('asterisk_plus.group_asterisk_admin'):
            return {
                'type': 'ir.actions.act_window',
                'res_model': 'asterisk_plus.user',
                'name': 'Users',
                'view_mode': 'tree,form' if release.version_info[0] <= 17 else 'list,form',
                'target': 'current',
            }
        else:
            if not self.env.user.asterisk_users:
                raise ValidationError('PBX user is not configured!')
            return {
                'type': 'ir.actions.act_window',
                'res_model': 'asterisk_plus.user',
                'res_id': self.env.user.asterisk_users.id,
                'name': 'User',
                'view_mode': 'form',
                'target': 'current',
            }

    @api.model
    def auto_create(self, users):
        """Auto create pbx user for every record in "users" recordset
        """
        server = self.env.ref('asterisk_plus.default_server')
        if not server.auto_create_pbx_users:
            debug(self, 'Auto create PBX users not enabled.')
            return
        extensions = {int(el) for el in self.search([]).mapped('exten') if el.isdigit()}
        if extensions:
            next_extension = max(extensions) + 1
        else:
            try:
                next_extension = int(self.env.ref('asterisk_plus.default_server').sip_peer_start_exten)
            except Exception as e:
                logger.exception('Wrong value for starting extension, taking 101.')
                next_extension = 101
        existing_users = self.env['asterisk_plus.user'].search([]).mapped('user')
        add_users = set(users) - set(existing_users)
        for user in add_users:
            # create SIP account only for PBX users.
            if not user.has_group('asterisk_plus.group_asterisk_user'):
                debug(self, 'Skip user {} as not in PBX user group.'.format(user.name))
                continue
            elif self.env['asterisk_plus.user'].search([('user', '=', user.id)]):
                debug(self, 'Skip PBX user {} as already created'.format(user.name))
                continue
            # create new pbx user
            debug(self, "Creating pbx user {} with extension {}".format(user.login, next_extension))
            asterisk_user = self.create([
                {'exten': "{}".format(next_extension), 'user': user.id},
            ])

            # Generate sip_user from user.login (without @domain) + user id
            sip_user = next_extension
            # create new channel for newly created user
            user_channel = self.env[
                'asterisk_plus.user_channel'].create({
                'name': '{}/{}'.format(server.sip_protocol, sip_user),
                'server': server.id,
                'asterisk_user': asterisk_user.id,
                'sip_user': sip_user,
                'sip_password': pwd.genword(length=choice(range(12,16))),
            })
            debug(self, 'Create sip_user {} id {} for {}'.format(user_channel.sip_user, user_channel.id, user.login))
            next_extension += 1

    def _get_call_count(self):
        for rec in self:
            rec.user_call_count = self.env[
                'asterisk_plus.call'].sudo().search_count(
                ['|', ('calling_user', '=', rec.user.id),
                      ('answered_user', '=', rec.user.id)])

    def _get_is_spy(self):
        for rec in self:
            call = self.env['asterisk_plus.call'].sudo().search([('is_monitored', '=', True),('is_active','=',True),('monitored_by','=',rec.exten)])
            if call:
                rec.is_spy = call.is_monitored
            else:
                rec.is_spy = False
            print('is_spy',call)

    def action_view_calls(self):
        # Used from the user calls view button.
        self.ensure_one()
        return {
            'name': "Calls",
            'type': 'ir.actions.act_window',
            'view_mode': 'tree' if release.version_info[0] <= 17 else 'list',
            'res_model': 'asterisk_plus.call',
            'domain': ['|', ('calling_user', '=', self.user.id),
                            ('answered_user', '=', self.user.id)],
        }

    def set_channel_transport_wizard(self):
        return {
            'name': "Set Channel Transport Wizard",
            'type': 'ir.actions.act_window',
            'view_mode': 'form',
            'res_model': 'asterisk_plus.set_channel_transport_wizard',
            'target': 'new',
            'context': {'active_ids': [k.id for k in self]}
        }


    @api.model
    def fagi_request(self, request):
        debug(self, 'AGI request: {}'.format(request))
        extension = request['agi_extension']
        agi_channel = request['agi_channel']
        channel = re.search('^(?P<channel>.+)-.+$', agi_channel).groupdict().get('channel')
        callerid = request['agi_callerid']
        # Find destination users by personal number or exten
        users = self.env['asterisk_plus.user'].search(
            ['|', ('did_number', '=', extension), ('exten', '=', extension)])
        endpoints = []
        if len(users) == 1:
            user = users[0]
            debug(self, 'Found PBX user {} by phone {}'.format(user.name, extension))
            for channel in users.channels:
                endpoint = channel.name.split('/')[1]
                endpoints.append(endpoint)
            res = []
            if user.record_calls:
                now = datetime.now()
                year = now.year
                month = now.month
                day = now.day
                res.append('EXEC MIXMONITOR {}/{}/{}/{}.wav,b'.format(year, month, day, request['agi_uniqueid']))
            res.append('PJSIP_DIAL_CONTACTS {} {},t'.format(','.join(endpoints), user.dial_timeout))
            return res
        elif len(users) > 1:
            # Multiple users, no voicemail
            debug(self, 'Found many users {} by phone {}'.format(
                [k.name for k in users], extension))
            for user in users:
                for channel in users.channels:
                    endpoint = channel.name.split('/')[1]
                    endpoints.append(endpoint)
            return [
                'EXEC VERBOSE "Muliple users by number {} found."'.format(extension),
                'PJSIP_DIAL_CONTACTS {} {},t'.format(','.join(endpoints),user.dial_timeout)
            ]
        else:
            debug(self, 'No PBX user by number %s found.' % extension)
            return []

    def apply_sip_peers(self):
        # Send a message to Agent to download SIP peers
        if self.server.generate_sip_peers:
            self.server.local_job(fun='sip.get_peers', args=self.server.id, res_notify_uid=self.env.uid)
        else:
            raise ValidationError('SIP peers generation not enabled!')

    @api.model
    def on_extension_status(self, values):
        if values.get('Event') != 'ExtensionStatus':
            debug(self, 'Wrong event for Asterisk SIP peer status: {}'.format(
                values))
            return False

        for rec in self.env['asterisk_plus.user'].search([]):
            if rec.exten == values.get('Exten'):
                rec.status = values.get('StatusText')
                # rec.ip_address = ''
                time_stamp = time.time()
                dt = datetime.fromtimestamp(time_stamp)
                rec.timestamp = dt.strftime('%Y-%m-%d %H:%M:%S')
                if values.get('StatusText') == 'Idle':
                    rec.state_icon = '<i class="fa fa-link text-success" aria-hidden="true"/></i>'
                if values.get('StatusText') == 'Unavailable':
                    rec.state_icon = '<i class="fa fa-chain-broken" aria-hidden="true"/></i>'
                self.env['asterisk_plus.settings'].odoo_pbx_notify(
                    '{}: {}'.format(
                        values.get('Exten'), values.get('StatusText')),
                    notify_uid=rec.user.id,
                    warning=False)
        return True

    @api.model
    def update_status(self, values):
        if values.get('Event') != 'PeerStatus' or values.get('ChannelType') != 'SIP':
            debug(self, 'Wrong event for Asterisk SIP peer status: {}'.format(
                values))
            return False
        channel, peer_name = values.get('Peer', '/').split('/')
        peer = self.env['asterisk_plus.user_channel'].search([('name', '=', values.get('Peer'))])
        if not peer:
            debug(self, 'Did not find peer {} to update status.'.format(
                peer_name
            ))
            return False
        channel, peer_name = peer.name.split('/')
        debug(self, 'update status for Peer {}'.format(
            peer_name))
        for rec in self.env['asterisk_plus.user'].search([]):
            if rec.channels.name == values.get('Peer'):
                rec.status = values.get('PeerStatus')
                rec.ip_address = values.get('Address')
                time_stamp = time.time()
                dt = datetime.fromtimestamp(time_stamp)
                rec.timestamp = dt.strftime('%Y-%m-%d %H:%M:%S')
                if values.get('PeerStatus') == 'Registered':
                    rec.state_icon = '<i class="fa fa-link text-success" aria-hidden="true"/></i>'
                else:
                    rec.state_icon = '<i class="fa fa-chain-broken" aria-hidden="true"/></i>'
                self.env['asterisk_plus.settings'].odoo_pbx_notify(
                    '{}: {}'.format(
                        values.get('Peer'), values.get('PeerStatus')),
                    notify_uid=rec.user.id,
                    warning=False)
        return True

    @api.model
    def _get_last_update(self):
        for rec in self:
            to_translate = self.env.context.get('lang', 'en_US')
            if to_translate != 'en_US':
                humanize.i18n.activate(to_translate)
            rec.last_update = humanize.naturaltime(
                fields.Datetime.from_string(rec.timestamp))


# ********************************************************************************************************
# ********************************************************************************************************
    def get_user_id(self):
        # self.ensure_one()
        rec = self.env.ref('asterisk_plus.default_server')
        asterisk_user = self.env.user.asterisk_users.filtered(
            lambda x: x.server == rec)
        return {
            'id': self.env.user.id,
            'exten': asterisk_user.exten,
            'is_login': asterisk_user.is_login,
            'login_exten': asterisk_user.login_exten,
            'is_dnd': asterisk_user.is_dnd,
            'is_cw': asterisk_user.is_cw,
            'is_cfw': asterisk_user.is_cfw,
            'cfw_ring_timer': asterisk_user.cfw_ring_timer,
            'cfw_timer': asterisk_user.cfw_timer,
            'cfw_type': asterisk_user.cfw_type,
            'sip_name': asterisk_user.sip_name,
            'cfw_dst': asterisk_user.cfw_dst,
            'is_spy': asterisk_user.is_spy,
            'path': asterisk_user.soft_phone_path or '',
            'auto_answer': asterisk_user.auto_answer,
            'aa_ring_time': asterisk_user.aa_ring_time,
        }

    def login_dashboard(self, exten=None):
        rec = self.env.ref('asterisk_plus.default_server')
        asterisk_user = self.env.user.asterisk_users.filtered(
            lambda x: x.server == rec)
        user = self.env['asterisk_plus.user'].search([
            ('id', '=', asterisk_user.id)], limit=1)

        if user.is_login:
            user.sudo().write({
                'is_login': False,
                'login_exten': None
            })
        else:
            user.sudo().write({
                'is_login': True,
                'login_exten': exten
            })


    def on_dashboard_hangup(self, channel):
        action = {
            'Action': 'Hangup',
            'Channel': channel,
        }
        asterisk_user = self.env.user.asterisk_users
        asterisk_user.server.ami_action(action, res_notify_uid=self.env.uid)

    def on_click_dnd(self,exten):
        rec = self.env.ref('asterisk_plus.default_server')
        asterisk_user = self.env.user.asterisk_users.filtered(
            lambda x: x.server == rec)
        user = self.env['asterisk_plus.user'].search([
            ('id', '=', asterisk_user.id)], limit=1)
        if (user.is_dnd):
            user.sudo().write({
                'is_dnd': False,
            })
            action = {
                'Action': 'UnSetCwDnd',
                'Family': 'DND',
                'Key': exten,
            }
        else:
            user.sudo().write({
                'is_dnd': True,
            })
            action = {
                'Action': 'SetCwDnd',
                'Family': 'DND',
                'Key': exten,
                'Val': 'YES',
            }
        asterisk_user = self.env.user.asterisk_users
        asterisk_user.server.ami_action(action, res_notify_uid=self.env.uid)

    def get_my_call_count(self,id,start_date,end_date):
        my_calls = self.env[
                'asterisk_plus.call'].sudo().search_count(
                [start_date,end_date,'|', ('calling_user', '=', id),
                      ('answered_user', '=', id)])
        my_answered = self.env[
                'asterisk_plus.call'].sudo().search_count(
                [start_date,end_date,('status', '=', 'answered'),'|', ('calling_user', '=', id),
                 ('answered_user', '=', id)])
        my_missed = self.env[
            'asterisk_plus.call'].sudo().search_count(
            [start_date,end_date,('status', '!=', 'answered'), '|', ('calling_user', '=', id),
             ('called_users', '=', id)])
        my_incoming = self.env[
            'asterisk_plus.call'].sudo().search_count(
            [start_date,end_date,('answered_user', '=', id)])
        my_outgoing = self.env[
            'asterisk_plus.call'].sudo().search_count(
            [start_date,end_date,('calling_user', '=', id)])
        self.env['odoo.socketio'].push_socketio_event(
            {'event': 'user_notification', 'data': {'message': 'Your order has shipped!'}, 'uid': id})
        return {
            'myCalls': my_calls,
            'myAnswered': my_answered,
            'myMissed': my_missed,
            'myIncoming': my_incoming,
            'myOutgoing': my_outgoing,
        }
    # def get_my_call_count(self,id,start_date,end_date):
    #     print(id)
    #     my_calls = self.env[
    #             'asterisk_plus.call'].sudo().search_count(
    #             [start_date,end_date])
    #     my_answered = self.env[
    #             'asterisk_plus.call'].sudo().search_count(
    #             [start_date,end_date,('status', '=', 'answered')])
    #     my_missed = self.env[
    #         'asterisk_plus.call'].sudo().search_count(
    #         [start_date,end_date,('status', '!=', 'answered')])
    #     my_incoming = self.env[
    #         'asterisk_plus.call'].sudo().search_count(
    #         [start_date,end_date,('direction', '=', 'in')])
    #     my_outgoing = self.env[
    #         'asterisk_plus.call'].sudo().search_count(
    #         [start_date,end_date,('direction', '=', 'out')])
    #     return {
    #         'myCalls': my_calls,
    #         'myAnswered': my_answered,
    #         'myMissed': my_missed,
    #         'myIncoming': my_incoming,
    #         'myOutgoing': my_outgoing,
    #     }

    def on_click_transfer(self,dst,res):
        # print(dst,res)
        # rec = self.env.ref('asterisk_plus.default_server')
        # asterisk_user = self.env.user.asterisk_users.filtered(
        #     lambda x: x.server == rec)
        # asterisk_user = self.env.user.asterisk_users
        # user = self.env['asterisk_plus.user'].search([
        #     ('id', '=', asterisk_user.id)], limit=1)
        action = {
            'Action': 'BlindTransfer',
            'Channel': res,
            'Exten': dst,
        }
        asterisk_user = self.env.user.asterisk_users
        asterisk_user.server.ami_action(action, res_notify_uid=self.env.uid)

    def on_click_set_cw(self,exten):
        asterisk_user = self.env.user.asterisk_users
        user = self.env['asterisk_plus.user'].search([
            ('id', '=', asterisk_user.id)], limit=1)
        if (user.is_cw):
            user.sudo().write({
                'is_cw': False,
            })
            action = {
                'Action':'UnSetCwDnd',
                'Family': 'CW',
                'Key': exten,
            }
        else:
            user.sudo().write({
                'is_cw': True,
            })
            action = {
                'Action': 'SetCwDnd',
                'Family': 'CW',
                'Key': exten,
                'Val': 'ENABLED',
            }
        asterisk_user.server.ami_action(action, res_notify_uid=self.env.uid)

    def on_click_set_aa(self,timer=0):
        asterisk_user = self.env.user.asterisk_users
        user = self.env['asterisk_plus.user'].search([
            ('id', '=', asterisk_user.id)], limit=1)
        if (user.auto_answer):
            user.sudo().write({
                'auto_answer': False,
            })
        else:
            user.sudo().write({
                'auto_answer': True,
                'aa_ring_time': timer,
            })

    def set_call_parking(self,channel,my_exten):
        action = {
            'Action': 'Park',
            'Channel': channel,
            'Channel2': my_exten
        }
        asterisk_user = self.env.user.asterisk_users
        asterisk_user.server.ami_action(action, res_notify_uid=self.env.uid)

    def set_call_un_parking(self,channel,my_exten):
        action = {
            'Action': 'Redirect',
            'Channel': channel,
            'Exten': my_exten
        }
        asterisk_user = self.env.user.asterisk_users
        asterisk_user.server.ami_action(action, res_notify_uid=self.env.uid)


    # def test_microsip_connection(self):
    #     asterisk_user = self.env.user.asterisk_users
    #     user = self.env['asterisk_plus.user'].search([
    #         ('id', '=', asterisk_user.id)], limit=1)
    #     # self.ensure_one()
    #     if not user.soft_phone_path:
    #         raise UserError("MicroSIP path not configured")
    #
    #
    #     response = requests.post(
    #             'http://192.168.1.2:3001/microsip/command',
    #             json={'command': '201'},
    #             headers={'Content-Type': 'application/json'}
    #         )
    #     return response
    def execute_soft_phone_command(self,command):
        from odoo.tools import config
        path = config.get("socketio_port", 3001)
        print(path)
        asterisk_user = self.env.user.asterisk_users
        user = self.env['asterisk_plus.user'].search([
            ('id', '=', asterisk_user.id)], limit=1)
        if not user.soft_phone_path:
            raise UserError("SoftPhone path not configured")
        url = 'http://' + path + '/soft_phone/command'
        requests.post(
            url= url,
            json={'command': command,'path':user.soft_phone_path},
            headers={'Content-Type': 'application/json'}
        )
        return True


    # def write(self, vals):
    #     # Prevent record update if update = 'no'. If statement hack to allow overwrite update value
    #     pbx_users = super(PbxUser, self).write(vals)
        # for rec in self:
        #     action = {
        #         'Action': 'setUserName',
        #         'cid': rec.exten,
        #         'name': rec.name
        #     }
        #     asterisk_user = self.env.user.asterisk_users
        #     asterisk_user.server.ami_action(action, res_notify_uid=self.env.uid)
        # print(pbx_users)
        # return pbx_users
    def set_user_name(self):
        for rec in self:
            action = {
                'Action': 'setUserName',
                'cid': rec.exten,
                'name': rec.name
            }
            asterisk_user = self.env.user.asterisk_users
            asterisk_user.server.ami_action(action, res_notify_uid=self.env.uid)




