from django import forms
from django.contrib.auth import get_user_model
from django.contrib.auth.forms import PasswordChangeForm, UserCreationForm

from .models import Group

User = get_user_model()


class RegisterForm(UserCreationForm):
    avatar = forms.ImageField(
        required=False,
        widget=forms.FileInput(attrs={'accept': 'image/*', 'class': 'file-input-hidden'}),
        label='Foto de perfil',
    )

    class Meta(UserCreationForm.Meta):
        model = User
        fields = ('username',)


class AccountProfileForm(forms.Form):
    username = forms.CharField(
        max_length=150,
        label='Nombre de usuario',
        widget=forms.TextInput(),
    )
    avatar = forms.ImageField(
        required=False,
        widget=forms.FileInput(attrs={'accept': 'image/*', 'class': 'file-input-hidden'}),
        label='Foto de perfil',
    )

    def __init__(self, *args, user=None, **kwargs):
        super().__init__(*args, **kwargs)
        self.user = user
        if user and not self.is_bound:
            self.fields['username'].initial = user.username

    def clean_username(self):
        username = self.cleaned_data['username'].strip()
        if not username:
            raise forms.ValidationError('El nombre de usuario no puede estar vacío.')
        qs = User.objects.filter(username__iexact=username)
        if self.user:
            qs = qs.exclude(pk=self.user.pk)
        if qs.exists():
            raise forms.ValidationError('Ese nombre de usuario ya está en uso.')
        return username


class CustomPasswordChangeForm(PasswordChangeForm):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['old_password'].label = 'Contraseña actual'
        self.fields['new_password1'].label = 'Nueva contraseña'
        self.fields['new_password2'].label = 'Repetir nueva contraseña'
        for field in self.fields.values():
            field.widget.attrs.setdefault('placeholder', '••••••••')


class GroupCreateForm(forms.ModelForm):
    class Meta:
        model = Group
        fields = ('name',)
        widgets = {
            'name': forms.TextInput(attrs={'placeholder': 'Nombre del grupo'}),
        }
        labels = {
            'name': 'Nombre del grupo',
        }