module.exports={
8:`from sklearn.decomposition import PCA
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

train = [[0, 1], [2, 1], [4, 5], [6, 6]]
held_out = [[8, 9]]
pipeline = make_pipeline(StandardScaler(), PCA(n_components=1))
pipeline.fit(train)
print(pipeline.transform(held_out))
`,
9:`from sklearn.cluster import KMeans

rows = [[1], [3], [7], [9]]
model = KMeans(n_clusters=2, random_state=42, n_init=10).fit(rows)
print(sorted(model.cluster_centers_.ravel().tolist()))
`,
10:`import tensorflow as tf

tf.keras.utils.set_random_seed(42)
model = tf.keras.Sequential([
    tf.keras.Input(shape=(2,)),
    tf.keras.layers.Dense(4, activation="relu"),
    tf.keras.layers.Dense(3),
])
model.compile(optimizer="adam",
              loss=tf.keras.losses.SparseCategoricalCrossentropy(from_logits=True))
x = tf.constant([[0., 0.], [0., 1.], [1., 0.], [1., 1.]])
y = tf.constant([0, 1, 1, 2])
model.train_on_batch(x, y)
assert tuple(model(x).shape) == (4, 3)
`,
11:`import tensorflow as tf

layers = [
    tf.keras.layers.Dense(16, kernel_initializer="he_normal"),
    tf.keras.layers.BatchNormalization(),
    tf.keras.layers.ReLU(),
    tf.keras.layers.Dense(1),
]
model = tf.keras.Sequential([tf.keras.Input(shape=(2,)), *layers])
x = tf.constant([[0., 1.], [2., 3.], [4., 5.]])
with tf.GradientTape() as tape:
    loss = tf.reduce_mean(tf.square(model(x, training=True)))
gradients = tape.gradient(loss, model.trainable_variables)
assert all(g is not None for g in gradients)
print(float(tf.linalg.global_norm(gradients)))
`,
12:`import tensorflow as tf

w = tf.Variable(1.)
with tf.GradientTape() as tape:
    loss = tf.square(2 * w - 6)
gradient = tape.gradient(loss, w)
w.assign_sub(0.1 * gradient)
assert abs(float(w.numpy()) - 2.6) < 1e-6
`,
13:`import tensorflow as tf

batches = (tf.data.Dataset.range(23)
           .map(lambda x: x * 2)
           .batch(5)
           .prefetch(tf.data.AUTOTUNE))
assert [len(batch) for batch in batches] == [5, 5, 5, 5, 3]
`,
14:`import tensorflow as tf

image = tf.reshape(tf.cast(tf.range(49), tf.float32), (1, 7, 7, 1))
padded = tf.pad(image, [[0, 0], [1, 1], [1, 1], [0, 0]])
filters = tf.ones((3, 3, 1, 2))
features = tf.nn.conv2d(padded, filters, strides=2, padding="VALID")
assert tuple(features.shape) == (1, 4, 4, 2)
`,
};
