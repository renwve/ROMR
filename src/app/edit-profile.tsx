import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { WhiteButton } from '@/components/WhiteButton';
import { colors } from '@/constants/theme';
import { Avatar } from '@/features/account/Avatar';
import { FormPage } from '@/features/account/FormPage';
import { useProfile } from '@/features/account/ProfileContext';
import { TextField } from '@/features/account/TextField';

const BIO_MAX = 150;
const USERNAME_RULE = /^[A-Za-z0-9_.]{3,20}$/;

// Opens the phone's photo library to pick a square profile photo, as a data:
// URI (kept with the rest of the profile). expo-image-picker is loaded only
// when it's needed, so a dev build made before it was added still opens the
// app, and just says it needs rebuilding here.
async function pickPhoto(): Promise<string | null> {
  try {
    const ImagePicker = await import('expo-image-picker');
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.4,
      base64: true,
    });
    const base64 = result.canceled ? null : result.assets[0]?.base64;
    return base64 ? `data:image/jpeg;base64,${base64}` : null;
  } catch {
    Alert.alert(
      'Unable to open photos',
      'Choosing a photo needs a development build that includes expo-image-picker.',
    );
    return null;
  }
}

// Account's Edit Profile (the header's pencil): the photo, name, username and
// bio. The check turns on once something has changed and the username is
// 3–20 letters, numbers, _ or . (a leading @ is dropped).
export default function EditProfileScreen() {
  const { profile, update } = useProfile();
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [avatar, setAvatar] = useState(profile.avatar);

  const cleanName = name.trim() || profile.name;
  const cleanUsername = username.trim().replace(/^@/, '');
  const cleanBio = bio.trim();
  const usernameOk = USERNAME_RULE.test(cleanUsername);
  const changed =
    cleanName !== profile.name ||
    cleanUsername !== profile.username ||
    cleanBio !== profile.bio ||
    avatar !== profile.avatar;

  return (
    <FormPage
      title="Edit Profile"
      saveLabel="Save profile"
      canSave={changed && usernameOk}
      onSave={() => update({ name: cleanName, username: cleanUsername, bio: cleanBio, avatar })}>
      <View style={styles.photo}>
        <Avatar name={cleanName} uri={avatar} size={96} />
        <View style={styles.photoButtons}>
          <WhiteButton
            label="Change Photo"
            icon={require('@/assets/icons/image-14.svg')}
            outlined
            onPress={async () => {
              const picked = await pickPhoto();
              if (picked) setAvatar(picked);
            }}
          />
          {avatar ? <WhiteButton label="Remove" outlined onPress={() => setAvatar(null)} /> : null}
        </View>
      </View>
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        maxLength={40}
        autoCapitalize="words"
      />
      <TextField
        label="Username"
        value={username}
        onChangeText={setUsername}
        maxLength={21}
        autoCapitalize="none"
        autoCorrect={false}
        hint={
          usernameOk ? undefined : (
            <Text style={styles.error}>3–20 letters, numbers, _ or . only.</Text>
          )
        }
      />
      <TextField
        label="Bio"
        value={bio}
        onChangeText={setBio}
        maxLength={BIO_MAX}
        multiline
        hint={`${bio.length}/${BIO_MAX}`}
      />
    </FormPage>
  );
}

const styles = StyleSheet.create({
  photo: {
    alignItems: 'center',
    gap: 16,
  },
  photoButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  error: {
    color: colors.red600,
  },
});
