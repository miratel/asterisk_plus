import logging
from odoo import fields, models, api
from odoo.exceptions import ValidationError

logger = logging.getLogger(__name__)

class CallForwardWizard(models.TransientModel):
    _name = 'asterisk_plus.call_forward_wizard'
    _description = 'Call Forward Wizard'

    is_cfw = fields.Boolean(string="CFW Active")
    cfw_ring_timer = fields.Selection(string="Call Forward Ring Time", selection=[
        ('0', 'Default'),
        ('1', '1'), ('2', '2'), ('3', '3'), ('4', '4'), ('5', '5'), ('6', '6'), ('7', '7'), ('8', '8'), ('9', '9'),
        ('10', '10'),
        ('11', '11'), ('12', '12'), ('13', '13'), ('14', '14'), ('15', '15'), ('16', '16'), ('17', '17'), ('18', '18'),
        ('19', '19'), ('20', '20'),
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
        ('101', '101'), ('102', '102'), ('103', '103'), ('104', '104'), ('105', '105'), ('106', '106'), ('107', '107'),
        ('108', '108'),
        ('109', '109'), ('110', '110'),
        ('111', '111'), ('112', '112'), ('113', '113'), ('114', '114'), ('115', '115'), ('116', '116'), ('117', '117'),
        ('118', '118'),
        ('119', '119'), ('120', '120')
    ], index=True, default='0')
    cfw_timer = fields.Selection(string="Ring Time", selection=[
        ('0', 'Default'),
        ('1', '1'), ('2', '2'), ('3', '3'), ('4', '4'), ('5', '5'), ('6', '6'), ('7', '7'), ('8', '8'), ('9', '9'),
        ('10', '10'),
        ('11', '11'), ('12', '12'), ('13', '13'), ('14', '14'), ('15', '15'), ('16', '16'), ('17', '17'), ('18', '18'),
        ('19', '19'), ('20', '20'),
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
        ('101', '101'), ('102', '102'), ('103', '103'), ('104', '104'), ('105', '105'), ('106', '106'), ('107', '107'),
        ('108', '108'),
        ('109', '109'), ('110', '110'),
        ('111', '111'), ('112', '112'), ('113', '113'), ('114', '114'), ('115', '115'), ('116', '116'), ('117', '117'),
        ('118', '118'),
        ('119', '119'), ('120', '120')
    ], index=True, default='0')
    cfw_type = fields.Selection(selection=[
        ('no', 'No Call Forward'), ('CF', 'Call Forward All'),
        ('CFB', 'Call Forward Busy'), ('CFU', 'Call Forward No Answer/Unavailable')], index=True, default='no',
        string="CFW Type")
    exten = fields.Char()
    cfw_dst = fields.Char(string="Forwarding To:")

    def submit(self):
        # user = self.env['asterisk_plus.user'].browse(self.env.context['active_ids'])
        # rec = self.env.ref('asterisk_plus.default_server')
        # asterisk_user = self.env.user.asterisk_users.filtered(
        #     lambda x: x.server == rec)
        asterisk_user = self.env.user.asterisk_users
        user = self.env['asterisk_plus.user'].search([
            ('id', '=', asterisk_user.id)], limit=1)
        user.is_cfw = self.is_cfw
        user.cfw_ring_timer = self.cfw_ring_timer
        user.cfw_timer = self.cfw_timer
        user.cfw_type = self.cfw_type
        user.cfw_dst = self.cfw_dst
        if not user.is_cfw:
            user.cfw_type = 'no'
            action = {
                'Action': 'CancelCallForward',
                'Key': user.exten,
                'ringtimer': user.cfw_timer,
            }
        else:
            if self.cfw_type =='no' or not self.cfw_type:
                raise ValidationError('Select Call Forwarding Type To Active CFW!')
            if not self.cfw_dst:
                raise ValidationError('Set Destination Number To Active CFW!')
            action = {
                'Action': 'SetCallForward',
                'Key': user.exten,
                'Family': user.cfw_type,
                'Val': user.cfw_dst,
                'cfringtimer': user.cfw_ring_timer,
                'ringtimer': user.cfw_timer,
            }
        asterisk_user = self.env.user.asterisk_users
        asterisk_user.server.ami_action(action, res_notify_uid=self.env.uid)

    @api.model
    def default_get(self, fields_list):
        defaults = super().default_get(fields_list)
        # user = self.env['asterisk_plus.user'].browse(self.env.context['active_ids'])

        # rec = self.env.ref('asterisk_plus.default_server')
        # asterisk_user = self.env.user.asterisk_users.filtered(
        #     lambda x: x.server == rec)
        asterisk_user = self.env.user.asterisk_users
        user = self.env['asterisk_plus.user'].search([
            ('id', '=', asterisk_user.id)], limit=1)

        # print(user.name)
        defaults.update({'is_cfw':user.is_cfw,'cfw_ring_timer':user.cfw_ring_timer,'cfw_timer': user.cfw_timer,'cfw_type': user.cfw_type, 'exten':user.exten, 'cfw_dst': user.cfw_dst})
        return defaults